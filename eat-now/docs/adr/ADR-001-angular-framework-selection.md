# ADR-001: Angular Framework Selection

**Date:** 2024-01-15
**Status:** Accepted
**Deciders:** Frontend Team Lead, Architecture Board

---

## Context

OneHostel needed a frontend framework for a multi-tenant hostel management SPA with:
- Role-based access control (RBAC) with 5+ role types
- Real-time WebSocket notifications
- Multi-language support (English + Hindi)
- PWA capabilities for mobile staff
- SSR support for future SEO requirements
- Strict TypeScript throughout

Evaluated: Angular 17, React 18 + Next.js, Vue 3 + Nuxt.

---

## Decision

**Use Angular 17.3 with NgModule-based architecture** (migrating select components to standalone).

---

## Rationale

| Criterion | Angular | React | Vue |
|-----------|---------|-------|-----|
| Built-in DI container | Yes | No | No |
| Built-in HTTP client | Yes | No | No |
| Built-in routing with guards | Yes | Third-party | Third-party |
| Strict TypeScript first-class | Yes | Partial | Partial |
| RBAC via route guards | Built-in | Manual | Manual |
| i18n (enterprise) | Built-in | Third-party | Third-party |
| Forms (reactive) | Built-in | Third-party | Third-party |
| SSR | @angular/ssr | Next.js | Nuxt |

Angular's all-in-one model eliminates the "choose your own adventure" ecosystem tax that
React projects pay. The Dependency Injection container is particularly valuable for our
service layering (interceptors, guards, session context).

---

## Consequences

- **Positive:** Consistent coding patterns, strong TypeScript, Angular Material UI library,
  built-in lazy loading, tree-shakeable modules.
- **Negative:** Larger initial learning curve than React, opinionated structure that requires
  following Angular idioms.
- **Risk:** Angular's release cadence (major versions every 6 months) requires periodic
  upgrade work. Mitigated by Angular's guaranteed 18-month LTS support per major version.

---

## Alternatives Rejected

- **React + Next.js:** Rejected due to ecosystem fragmentation (state, routing, DI all separate)
  and lack of built-in RBAC primitives.
- **Vue 3 + Nuxt:** Rejected due to smaller enterprise adoption and fewer qualified engineers
  available for the team.
