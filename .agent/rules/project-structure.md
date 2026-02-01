# Project Structure Guidelines

## Directory Overview

### `src/app/core`
- Contrary to standard Angular patterns, this project uses `core` as the main container for application features like Dashboard, Inventory, Tenant Management, etc.
- When adding a new primary application feature, check if it belongs in `core` first.

### `src/app/features`
- Used for configuration-heavy modules (Theme, System, Product, Payment Config).

### `src/app/uam`
- Specifically for Identity and Access Management (Users, Roles, Permissions).

### `src/app/shared`
- Contains truly reusable components used across multiple modules (e.g., `en-common-table`).

### `src/app/common-library`
- Contains shared enums, models, and the base `ApiService`.

## Component Placement
- If a component is a full page/route, place it in a subdirectory within its respective module (e.g., `core/inventory-stocks`).
- If a component is a modal/popup for a page, name it with a `-modal` or `-popup` suffix and place it in its own directory (e.g., `core/inventory-stocks-modal`).
