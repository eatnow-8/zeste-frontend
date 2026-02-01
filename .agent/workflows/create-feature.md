---
description: Steps to create a new feature module in the application
---

# Create New Feature Workflow

1.  **Define Requirement**: Understand the purpose of the new feature.
2.  **Generate Module**: Run `ng generate module features/<feature-name> --routing`.
3.  **Create Components**: Generate standard components for the feature using `ng generate component features/<feature-name>/components/<component-name>`.
4.  **Register Route**: Add the new module to `src/app/app-routing.module.ts` using lazy loading.
5.  **Service Integration**:
    - Create a service in the feature folder if feature-specific: `ng generate service features/<feature-name>/services/<feature-name>`.
    - Register API paths in `src/app/common-library/api-enum.ts`.
6.  **UI Implementation**:
    - Use variables from `styles.scss` for styling.
    - If a table is needed, configure it in `EnTableSearchviewService` and use `app-en-common-table`.
7.  **Testing**: Run `npm run test` to ensure no regressions.
