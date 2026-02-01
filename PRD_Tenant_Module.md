# Product Requirements Document (PRD) - Tenant Management & Experience

## 1. Introduction
This PRD outlines the technical and functional specifications for the Tenant-centric features of the Zeste Management System. The design philosophy is "Mobile-First," ensuring residents can manage their stay with minimal friction.

## 2. Functional Specifications

### 2.1. Tenant Mobile Portal (Feature List)

#### A. Pay Rent Module (`tenant-pay-rent`)
- **UI Components**:
    - **Summary Card**: Displays `Month`, `Total Amount`, `Status (Pending/Paid)`, and `Due Date`.
    - **Breakdown List**: Items: Room Rent, Electricity, Maintenance.
    - **Payment Gateway Integration**: Visual selection of payment methods (Mocked for now).
    - **Success Modal**: Renders a transaction summary with Transaction ID and Date.
- **Form Validation**: "Pay Now" button is disabled if `isProcessing` is true.

#### B. Complaints Management (`tenant-complaints`)
- **Dashboard**: Horizontal scroll cards showing counts for Total, Pending, and Resolved complaints.
- **List View**: Cards showing Category Icon, Status Badge, Title, and Priority.
- **Creation Form**:
    - **Fields**: Category (Dropdown), Priority (Toggles), Title (Input), Description (Textarea).
    - **Media**: Camera/Gallery upload for image attachments.
- **Interaction**: Bottom-sheet component for viewing full complaint details and Admin responses.

#### C. Announcements & Menu
- **Announcements**: List of cards with Title, Date, and Content.
- **Food Menu**: Tabbed or list view of meals (Breakfast, Lunch, Dinner).

### 2.2. Admin Tenant Management (`tenant-management`)
- **Grid View**: Searchable table showing Full Name, Email, Phone, Room No, Check-in Date, and Rent.
- **Status Management**: `Mat-Slide-Toggle` for immediate account activation/deactivation.
- **Registration Form**: Modal-based form to enter tenant PII (Personally Identifiable Information) and assign specific rooms/beds.

## 3. Technical Requirements

### 3.1. User Experience (UX)
- **Mobile Screens**: Defined by `.mobile-screen` class to simulate app-like behavior on mobile browsers.
- **Navigation**: App-bar style header with back-button and profile shortcut.
- **Feedback**: Loading spinners and success/error snackbars for all API interactions.

### 3.2. Data Management
- **Persistence**: Tenant-specific actions (like paying rent) must be logged with a timestamp and unique transaction ID.
- **Security**: Tenant routes must be protected by `AuthGuard` and `X-CLIENT-ID` injection to ensure they only interact with their specific property group.

## 4. User Journeys

### Journey 1: Raising a Maintenance Request
1. Tenant logs in and taps on "Complaints."
2. Taps "FAB (Floating Action Button)" to open the creation form.
3. Selects "Plumbing," sets priority to "High," and types "Leaky tap in Room 302."
4. Attaches a photo of the tap and taps "Submit."
5. Receives success notification and sees the complaint in the "Pending" list.

### Journey 2: Monthly Rent Payment
1. Tenant receives an automated notification (Email/Dashboard).
2. Taps "Pay Rent" from the home screen.
3. Verifies the breakdown of charges.
4. Selects "UPI" and taps "Pay."
5. Views the digital receipt and downloads it for records.

## 5. Success Metrics (KPIs)
- **Adoption Rate**: % of tenants using the digital portal vs. paying cash at the desk.
- **TAT (Turnaround Time)**: Average time from complaint submission to resolution.
- **Payment Latency**: % of payments made before the "Due Date."
