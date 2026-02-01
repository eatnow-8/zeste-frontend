# Product Requirements Document (PRD) - Zeste Management System

## 1. Introduction
This document details the functional and non-functional requirements for the Zeste Frontend application, built with Angular.

## 2. Target Users
1. **Super Admins**: Platform owners managing global settings.
2. **Property Managers/Staff**: Managing specific outlets, tenants, and rooms.
3. **Residents/Tenants**: Individuals living in the hostels.

## 3. Functional Requirements

### 3.1. Authentication and Authorization
- **Login**: Support for username/password login with JWT token generation.
- **Session Management**: Secure token storage in `sessionStorage` with automatic header injection via Interceptors.
- **RBAC**: UI elements and routes restricted based on roles (SUPER_ADMIN, STAFF, TENANT).
- **Client Isolation**: `X-CLIENT-ID` header required for all property-specific API calls.

### 3.2. Property & Room Management
- **Floor Configuration**: Create/Update/Delete floors.
- **Room Types**: Define variety of rooms with bed counts (e.g., 2-sharing, 4-sharing).
- **Amenities**: Manage standard amenities (Wi-Fi, AC, Geyser).
- **Room Details**: Link rooms to floors and room types; auto-generate beds based on room type.
- **Bed Status**: Track availability (Available, Occupied, Maintenance).

### 3.3. Tenant Management
- **Dashboard**: Overview of occupancy, pending payments, and active complaints.
- **Onboarding**: Multi-step form for tenant details, emergency contacts, and document uploads.
- **Rent Management**: View rent history, generate invoices, and mark payments.

### 3.4. Inventory System
- **Categories**: Organize items by type (Furniture, Hardware, Kitchen).
- **Stock Tracking**: Real-time view of quantity on hand.
- **Movement History**: Log of item check-ins and check-outs.
- **Supplier Directory**: List of vendors for procurement.

### 3.5. Operations
- **Maintenance**: Ticketing system where tenants raise issues and staff update status.
- **Announcements**: Push notifications or dashboard banners for property-wide updates.
- **Expense Logging**: Track operational costs (Utility bills, repairs).

## 4. Non-Functional Requirements

### 4.1. Performance
- **Lazy Loading**: Modules (Core, Auth, UAM) must be lazy-loaded to reduce initial bundle size.
- **Response Time**: UI transitions should happen within 200ms of API confirmation.

### 4.2. Usability & UI/UX
- **Design System**: Strict adherence to the Navy Blue (#1A365D) and Teal brand colors.
- **Typography**: Professional sans-serif fonts (e.g., Outfit, Inter).
- **Responsiveness**: Fully functional on Desktop and Tablet views.

### 4.3. Security
- **Token Handling**: JWT payload must be decoded to extract `clientId` and `username`.
- **HTTP Interception**: All API calls (except public ones) must carry `Authorization` and `X-CLIENT-ID` headers.

## 5. User Stories

| User | Goal | Reason |
| :--- | :--- | :--- |
| **Staff** | Create a new room | To increase the inventory of available sharing spaces. |
| **Staff** | View Tenant ID documents | To verify the resident before processing the onboarding. |
| **Tenant** | Raise a maintenance ticket | To get a leaking faucet fixed without physically visiting the office. |
| **Tenant** | Pay Rent online | To avoid cash transactions and keep a digital record. |
| **Super Admin** | Create a new Client account | To onboard a new property group onto the Zeste platform. |

## 6. Technical Architecture
- **Framework**: Angular 14+ / 15.
- **Styling**: SCSS with global variables for colors, spacing, and typography.
- **API Communication**: HttpClient service with a centralized `ApiService` and `AuthInterceptor`.
- **State Management**: RxJS Observables and BehaviorSubjects for auth state and loading indicators.
