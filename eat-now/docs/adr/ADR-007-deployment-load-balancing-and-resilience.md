# ADR-007: Same-origin deployment, load balancing and client resilience

**Date:** 2026-12-07
**Status:** Accepted
**Context source:** Zeste v2 deployment spec (EKS ap-south-1, ALB path routing) and the v2 UI integration guide.

---

## Context

- The production bundle hard-coded the backend IP (`http://13.206.58.74:5000`), and `environment.prod.ts`
  sent the literal text `${COMMN_HOST}/ws` to the browser (single quotes instead of a template literal).
- The backend runs as six horizontally scaled services behind a gateway and an ALB. Pods restart and
  drain; ALB IP addresses change.
- The meta-tag CSP in `index.html` pinned the same IP and did not allow Razorpay Checkout, which
  online rent payment and plan purchase need.
- The backend rate-limits logins per client IP (60/min), so a proxy that hides the client IP would
  throttle every user at once.

## Decision

1. **Same origin.** The SPA calls `/uam`, `/zestecore`, `/subscriptioncore`, `/communication`,
   `/api/v1/inv` and `/ws` on its own origin. nginx in the frontend image proxies them to the gateway
   (`docker/templates/default.conf.template`).
2. **Configured per deployment, not per build.** `API_UPSTREAM` / `WS_UPSTREAM` (host:port) are
   container env vars. `assets/runtime-config.json` is written at container start and read before
   bootstrap (`src/environments/runtime-config.ts`), so one artefact is promoted across environments.
   A static host without a proxy (e.g. Vercel) sets `apiBaseUrl` / `wsBaseUrl` there.
3. **Load balancing.** Frontend pods are stateless and expose `GET /healthz`, so any number of
   replicas can sit behind the ALB / a Kubernetes Service. nginx keeps a keep-alive pool to the
   gateway and re-resolves its DNS every 30 s (`server … resolve`), which follows ALB IP changes.
   The real client IP is forwarded (`X-Forwarded-For`, `real_ip_from TRUSTED_PROXY_CIDR`).
4. **Resilience without double-spend.** Only *safe reads* (list/search/inquiry/…, see
   `request-classifier.ts`) are retried: nginx retries them on connection errors, and
   `HttpResilienceInterceptor` retries them on 0/502/503/504 with exponential backoff and full jitter,
   and honours a short `Retry-After` on 429. Writes are never retried automatically.
   Stock movements and other non-idempotent calls carry an `idempotencyKey` instead.
5. **Caching.** Identical concurrent reads are de-duplicated. Reference lists (room types,
   amenities, floors, meal/complaint types, plans, item types, roles) are cached for 60 s per user and
   dropped on any write to the same resource. Money, stock and resident data are never cached by the
   app or the service worker.
6. **Static assets.** Content-hashed bundles are `immutable` for a year; `index.html`, the service
   worker files and `runtime-config.json` are always revalidated; gzip is enabled. Feature routes are
   lazy-loaded and preloaded when the browser is idle, except on Save-Data or 2G connections
   (`IdlePreloadingStrategy`).
7. **Security headers from nginx.** CSP (including Razorpay), `X-Frame-Options`, `nosniff`,
   `Referrer-Policy` and `Permissions-Policy` are sent as headers. The internal-only paths from the
   deployment spec (`/*/internal/*`, `/actuator/*`, `/subscriptioncore/quota/*`, …) return 404 at the
   edge as defence in depth; the ALB rules stay authoritative.

## Deployment

```sh
docker build -t zeste-frontend .
docker run -p 8080:80 \
  -e API_UPSTREAM=internal-zeste-gw-123.ap-south-1.elb.amazonaws.com:80 \
  -e WS_UPSTREAM=zeste-communication.zeste.svc.cluster.local:5003 \
  -e TRUSTED_PROXY_CIDR=10.0.0.0/16 \
  zeste-frontend
```

Kubernetes: run 2+ replicas, with readiness and liveness probes on `/healthz` and a
PodDisruptionBudget of `minAvailable: 1`.

## Consequences

- Browsers never see backend hosts; switching or scaling the backend is an env change.
- The websocket goes through nginx; `proxy_read_timeout 1h` and jittered client reconnects prevent
  every tab reconnecting at once when a communication pod restarts.
- `ng serve` still uses the absolute hosts in `environment.ts` / `environment.local.ts`.
