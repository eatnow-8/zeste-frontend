# Security Standards & Layers

## 1. Authentication & Authorization
- **Route Protection**: All routes requiring authentication must be protected by `authGuard` in `AppRoutingModule` or feature routing modules.
- **Token Management**: Use `TokenService` for all token operations. Tokens are stored in `sessionStorage` for enhanced security over `localStorage`.
- **Role-Based Access Control (RBAC)**: Use `getUserRoles()` from `TokenService` to conditionally show/hide UI elements based on user permissions.

## 2. HTTP Security
- **Auth Interceptor**: All outgoing HTTP requests automatically receive the `Bearer` token via `AuthInterceptor`.
- **Error Handling**: The interceptor handles `401 Unauthorized` errors by clearing tokens and redirecting to login.
- **Data Sanitization**: Avoid using `[innerHTML]`. If mandatory, use Angular's `DomSanitizer` to prevent XSS.
- **CSRF Protection**: Ensure the backend is configured for CSRF, and keep the frontend interceptors updated if specific CSRF headers are required.

## 3. Data Protection
- **Session Timeout**: Implement session timeout logic if required by enterprise standards.
- **Input Validation**: Use Angular Reactive Forms with built-in and custom validators to sanitize user input before it reaches the API.
- **Sensitive Data**: Never log sensitive data (passwords, tokens, PII) in the browser console.

## 4. Coding Practices
- **Environment Variables**: Store API URLs and other environment-specific settings in `src/environments/`.
- **Secrets**: Avoid hardcoding encryption keys or secrets in `.ts` files. Use environment configurations or fetch them from a secure backend service.
- **Least Privilege**: Components should only have access to the data and services they absolutely need.
- **Dependency Audit**: Regularly check `package.json` for vulnerable dependencies.
