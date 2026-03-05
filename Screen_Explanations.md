# Detailed Screen Analysis: Zeste Platform (PPT Resource Guide)

This document provides a deep-dive explanation for each platform screen to assist in preparing the CEO & Board of Directors presentation.

---

## 1. Security & Access Control

### **Login Screen**
*   **Purpose**: The entry point for all staff and administrative users.
*   **Functional Highlights**:
    *   **Secure Authentication**: Uses industry-standard JWT (JSON Web Tokens) for session management.
    *   **MFA-Ready**: Supports OTP (One-Time Password) verification for enhanced security.
    *   **Error Handling**: Smart messaging for "Account Locked" or "Invalid Credentials" to prevent brute-force attacks.
*   **Board Value**: Ensures zero unauthorized access to sensitive tenant and financial data.

### **Change Password Screen**
*   **Purpose**: Mandatory security protocol for first-time logins and periodic updates.
*   **Functional Highlights**:
    *   **Force Change**: Automatically triggers for new users or upon admin reset.
    *   **Validation**: Enforces strong password policies (Special characters, Length, History).
    *   **Self-Service**: Reduces IT overhead by allowing users to manage their credentials securely.

---

## 2. Global Communication Engine

### **Email Template Creation**
*   **Purpose**: Centralized management of all system-triggered communications.
*   **Functional Highlights**:
    *   **No-Code Editor**: Staff can create/edit beautifully formatted emails without technical help.
    *   **Dynamic Placeholders**: Uses smart tags like `{{tenant_name}}`, `{{due_date}}`, and `{{room_no}}` to personalize thousands of emails instantly.
    *   **Multi-Event Triggers**: Templates can be mapped to events like "New Booking", "Rent Overdue", or "Complaint Resolved".
*   **Board Value**: Ensures professional, consistent brand messaging across all properties.

---

## 3. Organizational Management

### **Client (Branch/Outlet) Onboarding**
*   **Purpose**: High-level setup of the property portfolio (e.g., individual hostels, PG buildings, or hotels).
*   **Functional Highlights**:
    *   **KYC Integration**: Uploading legal documents, tax IDs (GST/PAN), and trade licenses.
    *   **Entity Hierarchy**: Set up "Branches" (cities) and "Outlets" (specific buildings) under a single "Organization".
    *   **Banking Config**: Direct linkage for payment settlements at a per-outlet level.

---

## 4. Product Configuration (The "Core Engine")

### **Floor & Room Type Management**
*   **Floor Mapping**: Definable naming (e.g., "Mezzanine", "Premium Top Floor") with specific Wi-Fi zones.
*   **Standardized Types**: Create configurations like "Single Deluxe" or "4-Sharing Student Pod".
*   **Pricing Engine**: Set standard rent and security deposits per room type.

### **Amenities & Inventory**
*   **Amenity Taxonomies**: Define global facilities (Gym, High-Speed Internet, Laundry).
*   **Smart Tagging**: Easily map amenities to specific floors or individual premium rooms.

### **Room Onboarding**
*   **Unit Detail**: Assign room numbers, tag them to floors, and link them to "Room Types".
*   **Live Status Tracking**: Instant visual on which rooms are:
    *   *Available* (Ready for booking)
    *   *Occupied* (In-tenant)
    *   *Maintenance* (Blocked for repairs)
    *   *Cleaning* (Turnover phase)

### **Complaint Category Setup**
*   **Standardized Issues**: Defining buckets (Electrical, Plumbing, Housekeeping).
*   **Severity Levels**: Assigning priority (e.g., "No Water" = High, "Replace Lightbulb" = Low).

---

## 5. Food & Menu Operations

### **Meals Configuration & Menu Creator**
*   **Weekly Scheduling**: Create a recurring 7-day menu for Breakfast, Lunch, Snacks, and Dinner.
*   **Dietary Filtering**: Clear categorization of Veg, Non-Veg, and Egg items.
*   **Serving Windows**: strictly defined times (e.g., 8:00 AM - 10:00 AM) that sync with the Tenant App.
*   **Board Value**: Reduces food waste by allowing better procurement planning based on tenant diet preferences.

---

## 6. Resident Management

### **Tenant Onboarding**
*   **Digital Move-In**: A paperless process for resident registration.
*   **Check-in Workflow**: Capturing check-in dates, emergency contacts, and blood groups.
*   **Financial Ledger**: Automatically creates the first invoice, tracks the security deposit, and sets the recurring rent cycle.

### **Complaints Management (Operations)**
*   **Ticket Workflow**: From "Open" → "Assigned to Vendor" → "In-Progress" → "Resolved".
*   **Resource Allocation**: Assign specific staff (e.g., Electrician Ravi) to specific tickets.
*   **Performance Tracking**: Measuring SLA (Service Level Agreement) — how long it takes to solve a problem.

---

## 7. Next Development: The Future Roadmap

### **Razorpay Payment Integration**
*   **Automated Rent Collection**: Automatic link generation sent via WhatsApp/SMS/Email.
*   **One-Click Payments**: Support for UPI, Credit Cards, and Net Banking.
*   **Auto-Reconciliation**: The system automatically marks rent as "Paid" in the ledger once the bank confirms receipt — zero manual data entry.

### **Advanced Notification Suite**
*   **Proactive Alerts**: Reminders for unpaid bills or upcoming check-outs.
*   **System Notifications**: Instant mobile alerts when a technician arrives for a complaint.
*   **Announcement Broadcast**: Manager can send building-wide alerts (e.g., "Power cut scheduled for 2 PM") with a single click.

---
*This analysis provides the 'Why' behind every click, showcasing Zeste as a premium, data-driven property management ecosystem.*
