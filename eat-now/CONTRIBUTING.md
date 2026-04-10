# OneHostel Frontend — Contributing Guide

This guide establishes the coding standards, component patterns, and architectural rules
all contributors must follow to keep the codebase consistent and enterprise-grade.

---

## Table of Contents

1. [Component Patterns](#1-component-patterns)
2. [Service Placement Rules](#2-service-placement-rules)
3. [State Management](#3-state-management)
4. [HTTP & API Calls](#4-http--api-calls)
5. [Module Conventions](#5-module-conventions)
6. [TypeScript Rules](#6-typescript-rules)
7. [Testing Requirements](#7-testing-requirements)
8. [Git Workflow](#8-git-workflow)

---

## 1. Component Patterns

### Standard (NgModule) Component

Use this pattern for all new components in existing NgModules:

```typescript
import { Component, OnInit, OnDestroy, ChangeDetectionStrategy, Input, Output, EventEmitter } from '@angular/core';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

@Component({
  selector: 'app-my-feature',
  templateUrl: './my-feature.component.html',
  styleUrls: ['./my-feature.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush   // ← REQUIRED on all new components
})
export class MyFeatureComponent implements OnInit, OnDestroy {

  // ─── Inputs & Outputs ──────────────────────────────────────────────────────
  @Input() data: MyModel[] = [];
  @Output() itemSelected = new EventEmitter<MyModel>();

  // ─── State ─────────────────────────────────────────────────────────────────
  isLoading = false;

  // ─── Memory leak prevention ────────────────────────────────────────────────
  private readonly destroy$ = new Subject<void>();

  constructor(private myService: MyService) {}

  ngOnInit(): void {
    this.myService.someObservable$
      .pipe(takeUntil(this.destroy$))
      .subscribe(value => { /* ... */ });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
```

### Standalone Component

Use for new leaf components (no NgModule required):

```typescript
import { Component, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MaterialModule } from '../../material/material.module';

@Component({
  standalone: true,
  selector: 'app-my-widget',
  imports: [CommonModule, MaterialModule],
  templateUrl: './my-widget.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MyWidgetComponent {
  // ...
}
```

### Smart vs Presentational Components

| Type | Responsibility | Data Access |
|------|---------------|-------------|
| **Smart** | Fetches data, manages subscriptions | Injects services / StoreFacade |
| **Presentational** | Renders UI only | Via `@Input()` / `@Output()` |

- Smart components live in feature module root (e.g., `tenant-list.component.ts`)
- Presentational components live in `shared/components/` or feature `components/` sub-folder

**NEVER inject services into presentational components.**

### Rules

- `ChangeDetectionStrategy.OnPush` on **every** component — no exceptions
- `takeUntil(this.destroy$)` on **every** subscription
- No inline logic in templates — extract to methods or pipes
- Component selectors must start with `app-`

---

## 2. Service Placement Rules

```
common-library/services/   ← Infrastructure (API, token, session, encryption, localdata, validation)
shared/services/           ← UI services (layout, theme, breadcrumb, notification)
features/<name>/services/  ← Domain services for that feature only
```

| Service | Correct Location |
|---------|-----------------|
| `ApiService` | `common-library/services/` |
| `TokenService` | `common-library/services/` |
| `SessionContextService` | `common-library/services/` |
| `EncryptionService` | `common-library/services/` |
| `LocaldataService` | `common-library/services/` |
| `ValidationPatternsService` | `common-library/services/` |
| `LayoutService` | `shared/services/` |
| `ThemeService` | `shared/services/` |
| `BreadcrumbService` | `shared/services/` |
| `NotificationService` | `shared/services/` |
| `TenantService` | `features/tenant/services/` ← TODO: migrate |
| `RoomService` | `features/inventory/services/` ← TODO: migrate |

**Rule:** Domain services currently in `shared/services/` are tech-debt. When you
touch a domain service, move it to its feature module at the same time.

---

## 3. State Management

### Use StoreFacade for all store interactions

```typescript
// ✅ GOOD — use StoreFacade
constructor(private store: StoreFacade) {}

ngOnInit() {
  this.store.isAuthenticated$.subscribe(/* ... */);
  this.store.login('user', 'pass');
}

// ❌ BAD — don't inject Store directly in components
constructor(private store: Store<AppState>) {}
```

### When to use NgRx vs Signals vs local state

| Scenario | Use |
|----------|-----|
| Auth / session data | NgRx (auth slice) |
| Layout (sidebar, theme) | NgRx (layout slice) |
| Notifications | NgRx (notifications slice) |
| Derived auth values | Angular Signals (SessionContextService) |
| Component-local UI state | Component property / signal |
| Async server data (one-shot) | Service Observable, not store |

### Dispatch pattern

```typescript
// Actions describe WHAT happened, not HOW
this.store.login(username, password);   // facade dispatches AuthActions.login()

// Effects handle side effects (API calls, navigation, storage)
// Reducers handle state updates
// Selectors compute derived state
```

---

## 4. HTTP & API Calls

### Never use HttpClient directly

```typescript
// ✅ GOOD
constructor(private api: ApiService) {}
loadTenants() {
  this.api.doPost<TenantResponse>(APIPath.TENANT_LIST, body);
}

// ❌ BAD
constructor(private http: HttpClient) {}
loadTenants() {
  this.http.post('/api/tenants/list', body);
}
```

### Request body format

```typescript
// Standard wrapper — always use requestObject
const body = { requestObject: { page: 0, size: 10 } };

// With multi-tenant preference
const body = { preference: 'ALL', requestObject: { page: 0, size: 10 } };
```

### All endpoint paths go in APIPath enum

```typescript
// ✅ GOOD
this.api.doPost(APIPath.TENANT_CREATE, body);

// ❌ BAD
this.api.doPost('/tenants/create' as any, body);
```

---

## 5. Module Conventions

### Lazy loading — always

```typescript
// ✅ GOOD — lazy loaded
{
  path: 'features',
  loadChildren: () => import('./features/feature.module').then(m => m.FeatureModule)
}

// ❌ BAD — eagerly loaded feature
{ path: 'features', component: FeatureComponent }
```

### SharedModule exports

Only export components/pipes/directives that are truly reused across 3+ feature modules.
Do not add every component to SharedModule — that defeats lazy loading benefits.

---

## 6. TypeScript Rules

- `strict: true` is enforced — never use `// @ts-ignore`
- No `any` — use proper interfaces or `unknown` with type narrowing
- All HTTP response types must have an interface (not `any`)
- All `@Input()` properties must have explicit types
- Use `readonly` for properties that never reassigned after construction

```typescript
// ✅ GOOD
interface TenantResponse {
  success: boolean;
  data: Tenant[];
  message: string;
}

// ❌ BAD
doPost<any>(APIPath.TENANT_LIST, body)
```

---

## 7. Testing Requirements

### Coverage thresholds (enforced in CI)

| Metric | Minimum |
|--------|---------|
| Statements | 80% |
| Branches | 75% |
| Functions | 80% |
| Lines | 80% |

### What to test

- **Services:** Test all public methods with mocked dependencies
- **Components:** Test template bindings, user interactions, emitted events
- **Guards:** Test allowed/denied scenarios for each guard
- **Effects:** Test happy path + error path for each effect
- **Reducers:** Test each `on()` handler

### Test file naming

```
my-feature.component.ts     → my-feature.component.spec.ts
my-service.ts               → my-service.spec.ts
auth.effects.ts             → auth.effects.spec.ts
```

### Mocking pattern

```typescript
// Mock services with jasmine.createSpyObj
const apiServiceSpy = jasmine.createSpyObj('ApiService', ['doPost', 'doPostGet']);
apiServiceSpy.doPost.and.returnValue(of({ success: true, data: [] }));

TestBed.configureTestingModule({
  providers: [{ provide: ApiService, useValue: apiServiceSpy }]
});
```

---

## 8. Git Workflow

### Branch naming

```
feature/<ticket-id>-short-description
fix/<ticket-id>-short-description
refactor/<ticket-id>-short-description
docs/<ticket-id>-short-description
```

### Commit message format

```
<type>(<scope>): <short description>

<body — optional>
```

Types: `feat`, `fix`, `refactor`, `test`, `docs`, `chore`, `perf`

Examples:
```
feat(tenant): add bulk import from CSV
fix(auth): resolve token refresh race condition
refactor(inventory): move RoomService to inventory feature module
test(api): add unit tests for 401 retry logic
docs(adr): add ADR-007 for SSR strategy
```

### PR rules

- All PRs must pass CI (lint + tests + build)
- All PRs must maintain 80%+ coverage
- PRs touching shared infrastructure require team lead review
- No `--no-verify` commits — fix the linting issues

---

## Quick Reference Checklist for New Code

Before opening a PR, verify:

- [ ] `ChangeDetectionStrategy.OnPush` added to component
- [ ] `takeUntil(this.destroy$)` on all subscriptions
- [ ] No `any` types
- [ ] Service placed in correct layer (common-library / shared / feature)
- [ ] API calls go through `ApiService` only
- [ ] New endpoints added to `APIPath` enum
- [ ] State managed via `StoreFacade` (not raw BehaviorSubjects)
- [ ] Unit tests written (80%+ coverage maintained)
- [ ] ESLint passes with zero warnings
