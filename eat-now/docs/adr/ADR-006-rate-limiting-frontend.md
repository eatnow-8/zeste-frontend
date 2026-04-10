# ADR-006: Frontend Rate Limiting Strategy

**Date:** 2026-04-10
**Status:** Accepted
**Deciders:** Frontend Team Lead, Security Reviewer

---

## Context

Without client-side rate limiting:
- Rapid user clicks (double-submit, search-as-you-type) generate unnecessary API load
- Polling bugs or retry storms go undetected until production
- Brute-force login attempts are unconstrained from the UI

The backend must enforce its own rate limiting for true security. This decision
addresses the frontend's responsibility as a first line of defence.

---

## Decision

**Implement `RateLimitInterceptor` as an HTTP_INTERCEPTORS provider.**

The interceptor uses a **sliding window algorithm** per `method::path` key.

### Rules (first match wins)

| Pattern | Max Requests | Window |
|---------|-------------|--------|
| `/auth/*` | 5 | 60 s |
| `/upload`, `/download`, `/file` | 5 | 30 s |
| `/create`, `/update`, `/delete` | 10 | 10 s |
| `/list`, `/search`, `/all`, `/inquiry` | 20 | 10 s |
| (default) | 30 | 10 s |

### Interceptor Position

`RateLimitInterceptor` is registered **before** `AuthInterceptor` in the provider chain.
This ensures rate-limited requests are rejected before token injection occurs,
avoiding unnecessary token reads for clearly abusive calls.

---

## Why Sliding Window (not token bucket / fixed window)

- **Fixed window:** Allows 2× the limit at window boundary (burst problem)
- **Token bucket:** More complex to implement correctly
- **Sliding window:** Simple array-of-timestamps approach, accurate, minimal memory

---

## Consequences

- **Positive:** Prevents UI-generated request storms before they hit the network.
- **Positive:** Surfaces misconfigured polling/retry logic in development.
- **Positive:** Cheap to implement, zero external dependencies.
- **Negative:** Cannot prevent attacks from external clients — backend limiting is still required.
- **Negative:** Rate limit state resets on page refresh (in-memory only).
  This is intentional — persistent rate limiting across refreshes would degrade UX.

---

## Testing

Each rule should be tested in `rate-limit.interceptor.spec.ts`:
- Verify requests within limit pass through
- Verify `(limit + 1)`th request returns error observable
- Verify window expiry resets the bucket
- Verify different paths have independent buckets
