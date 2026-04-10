# ADR-003: Feature Module Architecture

**Date:** 2024-01-20
**Status:** Accepted
**Deciders:** Frontend Team Lead

---

## Context

A SPA serving hostel operators, tenants, finance staff, and super-admins needs:
- Role-gated feature access
- Fast initial load (code splitting)
- Clear developer ownership of code areas
- Consistent shared UI primitives

---

## Decision

**Four-layer module architecture:**

```
src/app/
├── auth/              # Authentication flows (login, password, OTP)
│
├── common-library/    # TRUE cross-cutting concerns — NO feature code
│   ├── constants/     # App-wide constants (StorageKeys, APIPath enums)
│   ├── interceptors/  # HTTP interceptors (auth, cache, rate-limit)
│   ├── models/        # Shared TypeScript interfaces (not domain models)
│   └── services/      # Infrastructure services (api, token, session,
│                      #   encryption, localdata, validation, preference)
│
├── shared/            # Shared UI building blocks
│   ├── components/    # Reusable presentational components
│   │   ├── header/
│   │   ├── sidenav/
│   │   ├── breadcrumb/
│   │   └── en-common-table/
│   ├── pipes/         # Shared pipes (mask, clean-breadcrumb)
│   ├── directives/    # Shared directives (mask-input)
│   └── services/      # UI-level services (layout, theme, breadcrumb,
│                      #   notification) + domain services pending migration
│
├── features/          # Lazy-loaded business domains
│   ├── tenant/        # Tenant onboarding & management
│   ├── inventory/     # Inventory, rooms, beds, floors
│   ├── operations/    # Complaints, maintenance, announcements
│   ├── finance/       # Payments, ledger, fee collection
│   ├── communication/ # Templates, OTP, notifications
│   └── config/        # System, product, payment configuration
│
├── uam/               # User Access Management (users, roles, privileges)
├── core/              # Error handling, dashboard, staff management
├── home/              # Post-login landing page
└── store/             # NgRx state (auth, layout, notifications)
```

---

## Service Placement Rules

| Service type | Location |
|-------------|----------|
| HTTP client wrapper | `common-library/services/api.service.ts` |
| Token/session management | `common-library/services/` |
| Encryption, local data loading | `common-library/services/` |
| Input validation patterns | `common-library/services/` |
| HTTP interceptors | `common-library/interceptors/` |
| UI layout/sidebar state | `shared/services/layout.service.ts` |
| Theme/branding | `shared/services/theme.service.ts` |
| Navigation breadcrumbs | `shared/services/breadcrumb.service.ts` |
| WebSocket notifications | `shared/services/notification.service.ts` |
| Domain services (tenant, room, etc.) | Their feature module's `services/` folder |

**NOTE:** Domain services currently in `shared/services/` (tenant, room, bed, floor, etc.)
are there for historical reasons. They should be migrated to their feature module on the
next refactor pass. See ADR-004 for the migration plan.

---

## Lazy Loading Strategy

All feature modules use `loadChildren` with Angular Router:
```typescript
{ path: 'features', loadChildren: () => import('./features/...').then(m => m.FeatureModule) }
```

This ensures the initial bundle only contains: AppModule, AuthModule, SharedModule, CommonLibrary.
Feature code is loaded only when the user navigates to that section.

---

## Consequences

- **Positive:** Clear ownership, fast initial load, enforced separation of concerns.
- **Negative:** Domain services in `shared/services/` are an acknowledged tech-debt item.
- **Action:** Create GitHub issue to track migration of domain services to feature modules.
