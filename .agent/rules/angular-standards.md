# Angular Coding Standards

## Project Overview
This is an Angular 17 Enterprise Application (Eat Now / Zeste Frontend) focusing on Hostel Management. It uses Angular Material, Bootstrap 5, and custom SASS-based design tokens.

## General Principles
- **Module-based Components**: This project uses a non-standalone, module-based architecture. Always register new components in their respective module's `declarations` and `exports` (if needed).
- **Routing**: Use `AppRoutingModule` and feature-specific routing modules (e.g., `CoreRoutingModule`, `SharedRoutingModule`) for all navigation. Lazy loading is preferred for feature modules.
- **Type Safety**: Use TypeScript interfaces/types for all data models. Avoid `any`.
- **Reactive Programming**: Prefer RxJS over manual state management. Use the `async` pipe in templates to handle subscriptions.
- **Security**: Adhere to the `security-standards.md` guidelines for authentication, HTTP security, and data protection.
- **Component Structure**:
  - Keep logic in `.ts`, styling in `.scss`, and structure in `.html`.
  - Use `ChangeDetectionStrategy.OnPush` for performance-sensitive components.

## Naming Conventions
- **Components**: `app-<feature>-<name>` (e.g., `app-uam-user-list`).
- **Services**: `<name>.service.ts` (e.g., `auth.service.ts`).
- **Interfaces**: `<name>.interface.ts` or `model.ts`.
- **Variables**: `camelCase`.
- **Constants**: `UPPER_SNAKE_CASE`.

## File Organization
- `src/app/core`: Singleton services, guards, interceptors.
- `src/app/shared`: Reusable components, pipes, directives.
- `src/app/features`: Feature-specific modules and components.
- `src/app/uam`: User Access Management specific logic.

## Common Components
- Always check `src/app/shared` for existing components like `en-common-table` before building new ones.
- Use the `EnTableSearchviewService` for table configurations.
