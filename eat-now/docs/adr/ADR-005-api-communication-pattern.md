# ADR-005: Centralized API Communication Pattern

**Date:** 2024-02-01
**Status:** Accepted
**Deciders:** Frontend Team Lead

---

## Context

100+ API endpoints across auth, UAM, inventory, finance, operations, and communication
domains. Without a consistent pattern, each service could implement HTTP differently,
making error handling, token injection, and caching inconsistent.

---

## Decision

**Single `ApiService` as the only class allowed to make HTTP calls.**

All feature services call `ApiService` methods — never `HttpClient` directly.

### Method Signatures

```typescript
// Authenticated POST
doPost<T>(path: APIPath, body: object): Observable<T>

// Authenticated GET
doPostGet<T>(path: APIPath): Observable<T>

// Unauthenticated POST (login, forgot-password)
doPostWithOutToken<T>(path: APIPath, body: object): Observable<T>

// Multipart file upload
doPostParams<T>(path: APIPath, formData: FormData): Observable<T>

// File download (returns Blob)
downloadFile(path: APIPath): Observable<Blob>
```

### Request Format

All requests follow the standard wrapper:
```typescript
{
  requestObject: { /* actual data */ }
}
// or with multi-tenant preference:
{
  preference: 'ALL' | 'YOURS',
  requestObject: { /* actual data */ }
}
```

### API Paths Enum

All endpoint paths are defined in `APIPath` enum (`common-library/constants/`).
**Never hardcode API strings in services or components.**

```typescript
// GOOD
this.apiService.doPost(APIPath.TENANT_CREATE, body)

// BAD — don't do this
this.http.post('/api/tenants/create', body)
```

### Error Handling in ApiService

| HTTP Status | Action |
|-------------|--------|
| 0 (network) | Show "offline" warning |
| 400 | Show validation error from response body |
| 401 | Auto-refresh token → retry → logout if refresh fails |
| 403 | Show "access denied" message |
| 404 | Show "not found" message |
| 500+ | Show "server error" message |

### Caching (CacheInterceptor)

- GET + POST `/list`/`/search` requests are cached for 5 minutes
- Cache is keyed by URL + request body hash
- Any POST/PUT/DELETE to the same resource path invalidates the cache

### Rate Limiting (RateLimitInterceptor)

Client-side sliding-window rate limiter:
- Auth endpoints: 5 req / 60s
- File operations: 5 req / 30s
- Mutations: 10 req / 10s
- Lists/search: 20 req / 10s
- Default: 30 req / 10s

---

## Consequences

- **Positive:** One place to add logging, metrics, or middleware. Consistent error UX.
- **Positive:** All feature services are trivially testable (mock ApiService).
- **Negative:** ApiService becomes a high-responsibility class — changes affect entire app.
  **Mitigation:** Comprehensive unit tests for ApiService.
- **Negative:** The `APIPath` enum grows large (100+ entries). Consider splitting into
  domain-specific enums in a future refactor.
