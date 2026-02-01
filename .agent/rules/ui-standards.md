# UI Design Standards

## Design System
The application uses a custom design system based on SASS tokens defined in `src/styles.scss`.

## Colors
Use CSS variables for colors to support theme switching (Dark/Light):
- **Primary**: `var(--brand-primary)` (#1A365D)
- **Secondary**: `var(--brand-secondary)` (#12B393)
- **Success**: `var(--status-success-color)` / `var(--status-success-bg)`
- **Error**: `var(--status-error-color)` / `var(--status-error-bg)`
- **Background**: `var(--bg-page)`

## Typography
- **Font Family**: 'Poppins', sans-serif.
- **Heading scale**: Use classes like `.f-24-b` (24px, bold), `.f-16-m` (16px, medium) etc., as defined in `styles.scss`.

## Layout
- **Gaps/Spacing**: Use standard spacing utilities or variables if available.
- **Card Design**: Use `var(--card-background)` and `var(--card-border)`.
- **Responsive**: Use mixins `@include mobile`, `@include tablet`, `@include desktop` from `styles.scss`.

## Interaction
- **Buttons**:
  - Primary: Uses `var(--button-background)`.
  - Hover: Uses `var(--button-hover)`.
- **Icons**: Use Bootstrap Icons or Material Icons as configured.

## Component Specifics
- **Tables**: Use `app-en-common-table`.
- **Forms**: Use Angular Reactive Forms with Material Form Fields.
- **Dialogs**: Use `MatDialog` for all modals.
