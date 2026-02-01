---
name: component-creator
description: Skill for creating standard Angular components following project patterns.
---

# Component Creator Skill

Use this skill when you need to create a new Angular component. It ensures the component follows the project's design system and coding standards.

## Instructions

1.  **Identify Location**: Components should generally be in `src/app/features/<feature>/components` or `src/app/shared`.
2.  **Generate Files**: Use `ng generate component <path>`. By default, components in this project are NOT standalone.
3.  **Register in Module**: Ensure the new component is added to the `declarations` array of its parent module (e.g., `CoreModule` or a feature module). If it needs to be used outside that module, also add it to the `exports` array.
4.  **Routing**: If the component is a new page, register its route in the relevant routing module (e.g., `CoreRoutingModule`).
5.  **Template Pattern**:
    - Use `<div class="container-fluid">` or `<div class="card">` as a wrapper.
    - Use typography classes from `styles.scss` (e.g., `f-24-b` for titles).
    - Use Material components (`mat-card`, `mat-form-field`, etc.) for consistency.
6.  **Styling Pattern**:
    - Use CSS variables for colors.
    - Follow the responsive mixins.

## Example (Card Based Component)
```html
<div class="card p-4">
  <div class="d-flex justify-content-between align-items-center mb-4">
    <h2 class="f-24-b">Title</h2>
    <button mat-flat-button color="primary">Action</button>
  </div>
  <div class="card-content">
     <!-- Component logic here -->
  </div>
</div>
```
