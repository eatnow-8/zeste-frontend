# Business Requirements Document (BRD) - Tenant Management & Experience

## 1. Executive Summary
The Tenant Module of the Zeste Management System is designed to digitize the resident lifecycle. Its primary goal is to provide tenants with a "Hostel in your Pocket" experience via a mobile-first interface while giving property managers control over tenant data and financial compliance.

## 2. Business Objectives
- **Self-Service Empowerment**: Enable tenants to handle payments and complaints without physical intervention.
- **Financial Accuracy**: Ensure transparent rent breakdowns and automated receipt generation.
- **Operational Speed**: Reduce the turnaround time (TAT) for maintenance issues through a direct status-tracking system.
- **Enhanced Communication**: Bridge the gap between management and residents through digital announcements.

## 3. Scope of the Tenant Module
The module encompasses two primary user interfaces:
1. **Tenant Mobile Portal**: A mobile-responsive web interface for residents.
2. **Admin Control Panel**: A desktop interface for property staff to manage tenant records.

## 4. Business Requirements

### 4.1. Financial Operations (Rent & Payments)
- **Requirement 1**: The system must display a clear "Total Due" and "Due Date" for each month.
- **Requirement 2**: Tenants must see a componentized view of their rent (Base Rent + Utilities + Maintenance).
- **Requirement 3**: Multiple digital payment modes (UPI, Cards, Net Banking) must be supported.
- **Requirement 4**: A digital, downloadable receipt must be issued immediately after a successful transaction.

### 4.2. Incident Management (Complaints)
- **Requirement 5**: Tenants must be able to raise maintenance or service requests with priority levels (Low, Medium, High).
- **Requirement 6**: Support for photo attachments to provide visual evidence of issues.
- **Requirement 7**: Real-time status tracking (Pending → In Progress → Resolved).
- **Requirement 8**: Management response field to acknowledge and update the tenant.

### 4.3. Information & Welfare
- **Requirement 9**: A centralized board for viewing property announcements.
- **Requirement 10**: Daily/Weekly menu availability for food services (if applicable).

### 4.4. Administration (Staff Side)
- **Requirement 11**: Ability to register new tenants with full contact and room details.
- **Requirement 12**: Toggle switch to Enable/Disable tenant access (Active/Inactive status).
- **Requirement 13**: Automatic link between tenant check-in date and rent billing cycle.

## 5. User Roles and Access
- **Tenant**: Access to their own payments, complaints, announcements, and profile.
- **Staff/Admin**: Full visibility of all tenants, ability to mark payments, resolve complaints, and update statuses.
