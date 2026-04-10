# ADR-004: JWT Authentication Strategy

**Date:** 2024-01-25
**Status:** Accepted
**Deciders:** Frontend Team Lead, Security Reviewer

---

## Context

OneHostel serves multiple user roles (SUPER_ADMIN, HOSTEL_ADMIN, STAFF, TENANT)
across a multi-tenant architecture (parent hostels with child branches). The
authentication strategy must:

1. Be stateless (API-friendly)
2. Support role-based access control
3. Handle multi-tenant context (clientId + childId)
4. Enforce first-login password changes
5. Automatically expire sessions

---

## Decision

**JWT-based authentication with sessionStorage, four guards, and proactive expiry monitoring.**

### Flow

```
User → Login Form
  → POST /uam/auth/login
  → JWT received → sessionStorage (ACCESS_TOKEN + USER_SESSION)
  → AuthInterceptor injects Bearer header on all subsequent requests
  → authGuard checks token validity on each route activation
  → Expiry timer (setTimeout) → automatic logout
```

### Guards

| Guard | Purpose |
|-------|---------|
| `authGuard` | Protects all authenticated routes |
| `loginGuard` | Prevents re-login when already authenticated |
| `passwordChangeGuard` | Forces password change before app access |
| `roleGuard` | Checks `route.data.roles` against user's JWT roles |

### Token Storage

- **sessionStorage** (not localStorage): session cleared when browser tab closes.
  Reduces exposure window compared to localStorage.
- Tokens are NOT stored in httpOnly cookies due to backend constraints.

### Multi-Tenant Context

JWT payload contains:
```json
{
  "sub": "username",
  "roles": ["ROLE_SUPER_ADMIN"],
  "clientId": "zeste_parent_id",
  "childId": "zeste_child_id",
  "iat": 1700000000,
  "exp": 1700086400
}
```

`clientId` and `childId` drive the "preference" system:
- SUPER_ADMIN + no childId → can view ALL child hostels
- Any user with childId → sees only their hostel

---

## Security Considerations

### Known Limitations (accepted for now)

1. **Client-side only RBAC:** Route guards are bypassable via DevTools.
   **Mitigation:** All API endpoints must validate roles server-side. Guards are
   UX conveniences, not security boundaries.

2. **sessionStorage XSS risk:** If an attacker injects script, tokens can be read.
   **Mitigation:** Angular's template escaping, DomSanitizer, strict CSP headers.
   **TODO:** Migrate to httpOnly cookies when backend supports it.

3. **JWT decode without verification:** Client decodes JWT locally.
   **Non-issue:** Client never trusts client-decoded data for security decisions.
   All trust comes from the server validating the JWT signature.

### Planned Improvements

- [ ] Add token refresh endpoint and implement silent refresh before expiry
- [ ] Migrate to httpOnly SameSite=Strict cookies
- [ ] Add device fingerprinting for anomaly detection

---

## Consequences

- **Positive:** Simple, stateless, works with any CDN/load balancer.
- **Positive:** Role data in token avoids extra roundtrip on each page load.
- **Negative:** Tokens in sessionStorage are XSS-readable (accepted risk).
- **Negative:** No silent refresh — users get logged out when token expires mid-session.
