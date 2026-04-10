# ADR-002: NgRx for Centralized State Management

**Date:** 2024-03-01 (implemented 2026-04-10)
**Status:** Accepted
**Deciders:** Frontend Team Lead, Senior Engineers
**Supersedes:** Scattered BehaviorSubject/Signal state across 8+ services

---

## Context

State was previously managed via:
- `LoginService.authState$` (BehaviorSubject)
- `SessionContextService` (Angular Signals)
- `LayoutService.collapsed$` (BehaviorSubject)
- `NotificationService` (inline state)
- Various component-level subjects

This caused:
1. **State drift** — multiple services held partial copies of the same auth data
2. **Hard to debug** — no centralized state snapshot
3. **Race conditions** — BehaviorSubjects across services could get out of sync
4. **No time-travel debugging** — impossible to reproduce state-dependent bugs

---

## Decision

**Adopt NgRx Store** for centralized state with:
- `@ngrx/store` — reducers and actions
- `@ngrx/effects` — async side effects (API calls, navigation)
- `@ngrx/entity` — normalized collection state (notifications)
- `@ngrx/store-devtools` — Redux DevTools integration

**State slices:**
```
AppState
├── auth          → session, isAuthenticated, roles, loading, error
├── layout        → sidebarCollapsed, isMobile, isTablet, isDarkTheme
└── notifications → EntityState<Notification>, unreadCount
```

**Facade pattern:** All components interact with `StoreFacade` (not the store directly).
This decouples the UI layer from NgRx internals, making future store refactoring transparent.

---

## Rationale

| Criterion | NgRx | NGXS | Akita | Signals only |
|-----------|------|------|-------|--------------|
| Angular integration | Native | Good | Good | Native |
| DevTools / time-travel | Yes | Yes | Yes | No |
| Async effects | Built-in | Built-in | Built-in | Manual |
| Enterprise adoption | Highest | Medium | Low | N/A |
| Team familiarity | Medium | Low | Low | High |
| Immutability enforced | Yes | Partial | Partial | No |

NgRx was chosen over NGXS due to stronger community support, better DevTools,
and alignment with the Redux pattern that most senior Angular engineers know.

Signals are retained for derived/computed state within `SessionContextService`
to benefit from fine-grained reactivity in templates. NgRx and Signals coexist.

---

## Architecture

```
Component
   │
   ▼
StoreFacade          ← single entry point, hides NgRx details
   │
   ├─ dispatch(action) ──► Reducer ──► State
   │
   └─ select(selector) ◄── State
         │
         └─ Effects ──► API Service ──► dispatch(success/failure)
```

---

## Consequences

- **Positive:** Predictable state, Redux DevTools, clear data flow, testable effects.
- **Positive:** Facade pattern means components never import from `@ngrx/store` directly.
- **Negative:** More boilerplate vs. plain services (actions + reducer + effects + selectors
  per feature).
- **Accepted tradeoff:** Boilerplate cost is justified by debuggability and predictability
  at enterprise scale.

---

## Migration Strategy

Existing services (`LoginService`, `LayoutService`) are NOT removed — they still
perform business logic. NgRx effects call these services. Components that previously
subscribed to `LoginService.authState$` should migrate to `StoreFacade.isAuthenticated$`.
