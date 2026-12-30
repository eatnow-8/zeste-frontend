import { Injectable } from '@angular/core';

/**
 * Error Messages Service
 * Centralized service for all form validation error messages
 * Following coding standards and market best practices
 */
@Injectable({
    providedIn: 'root'
})
export class ErrorMessagesService {

    /**
     * Common Required Field Messages
     */
    readonly REQUIRED = {
        DEFAULT: 'This field is required',
        NAME: 'Please enter a valid name',
        EMAIL: 'Email address is required',
        PHONE: 'Phone number is required',
        PASSWORD: 'Password is required',
        CONFIRM_PASSWORD: 'Please confirm your password',
        SELECT: 'Please select an option',
        TERMS: 'You must accept the terms and conditions'
    };

    /**
     * Format/Pattern Error Messages
     */
    readonly FORMAT = {
        EMAIL: 'Please enter a valid email address',
        PHONE: 'Please enter a valid 10-digit mobile number',
        PHONE_INVALID: 'Mobile number must start with 6, 7, 8, or 9',
        AADHAR: 'Aadhar number must be 12 digits and start with 2–9',
        AADHAR_FORMAT: 'Please enter a valid Aadhar number starting with 2–9 (XXXX XXXX XXXX)',
        PAN: 'PAN must be in format: ABCDE1234F',
        PAN_INVALID: 'Please enter a valid PAN number',
        GSTIN: 'Please enter a valid GSTIN',
        PINCODE: 'Pincode must be 6 digits',
        FSSAI: 'FSSAI number must be 14 digits',
        IFSC: 'Please enter a valid IFSC code',
        ACCOUNT_NUMBER: 'Account number must be 9-18 digits',
        URL: 'Please enter a valid URL',
        UPI: 'Please enter a valid UPI ID'
    };

    /**
     * Length Validation Messages
     */
    readonly LENGTH = {
        MIN_NAME: 'Name must be at least 3 characters',
        MAX_NAME: 'Name cannot exceed 100 characters',
        MIN_PASSWORD: 'Password must be at least 8 characters',
        MAX_PASSWORD: 'Password cannot exceed 50 characters',
        MIN_PHONE: 'Phone number must be 10 digits',
        MAX_PHONE: 'Phone number cannot exceed 10 digits',
        MIN_DESCRIPTION: 'Description must be at least 10 characters',
        MAX_DESCRIPTION: 'Description cannot exceed 500 characters'
    };

    /**
     * Password Validation Messages
     */
    readonly PASSWORD = {
        WEAK: 'Password is too weak',
        MATCH: 'Passwords do not match',
        UPPERCASE: 'Password must contain at least one uppercase letter',
        LOWERCASE: 'Password must contain at least one lowercase letter',
        NUMBER: 'Password must contain at least one number',
        SPECIAL: 'Password must contain at least one special character (@$!%*?&#)',
        STRONG: 'Password must be 8+ characters with uppercase, lowercase, number, and special character'
    };

    /**
     * Business/Onboarding Messages
     */
    readonly BUSINESS = {
        HOSTEL_NAME: 'Please enter the hostel name',
        HOSTEL_TYPE: 'Please select the hostel type',
        ADDRESS: 'Please enter the complete address',
        CITY: 'Please enter the city name',
        STATE: 'Please select the state',
        PINCODE: 'Please enter a valid 6-digit pincode (it cannot start with 0)',
        PROPERTY_TYPE: 'Please select property ownership type'
    };

    /**
     * API/Server Error Messages
     */
    readonly API = {
        NETWORK_ERROR: 'Unable to connect to the server. Please check your internet connection.',
        TIMEOUT: 'Request timed out. Please try again.',
        SERVER_ERROR: 'Server error. Please try again later.',
        UNAUTHORIZED: 'Your session has expired. Please login again.',
        FORBIDDEN: 'Access denied. Please contact administrator.',
        NOT_FOUND: 'The requested resource was not found.',
        BAD_REQUEST: 'Invalid request. Please check your input.',
        CONFLICT: 'This record already exists.',
        UNKNOWN: 'An unexpected error occurred. Please try again.'
    };

    /**
     * Authentication Messages
     */
    readonly AUTH = {
        LOGIN_SUCCESS: 'Login successful!',
        LOGIN_FAILED: 'Invalid username or password.',
        LOGOUT_SUCCESS: 'You have been logged out successfully.',
        SESSION_EXPIRED: 'Your session has expired. Please login again.',
        PASSWORD_CHANGED: 'Password changed successfully!',
        PASSWORD_CHANGE_FAILED: 'Failed to change password. Please try again.',
        INVALID_CREDENTIALS: 'Invalid credentials. Please try again.',
        ACCOUNT_LOCKED: 'Account is locked. Please contact administrator.'
    };

    /**
     * Success Messages
     */
    readonly SUCCESS = {
        SAVE: 'Data saved successfully!',
        UPDATE: 'Data updated successfully!',
        DELETE: 'Data deleted successfully!',
        SUBMIT: 'Form submitted successfully!',
        UPLOAD: 'File uploaded successfully!',
        DRAFT_SAVED: 'Draft saved successfully!'
    };

    /**
     * Get error message for a specific form control error
     * @param controlName - Name of the form control
     * @param errorKey - The validation error key (required, pattern, minlength, etc.)
     * @param errorValue - The error value object
     */
    getErrorMessage(controlName: string, errorKey: string, errorValue?: any): string {
        // Handle common validation errors
        switch (errorKey) {
            case 'required':
                return this.getRequiredMessage(controlName);
            case 'email':
                return this.FORMAT.EMAIL;
            case 'pattern':
                return this.getPatternMessage(controlName);
            case 'minlength':
                return `Minimum ${errorValue?.requiredLength || 3} characters required`;
            case 'maxlength':
                return `Maximum ${errorValue?.requiredLength || 100} characters allowed`;
            case 'min':
                return `Value must be at least ${errorValue?.min}`;
            case 'max':
                return `Value cannot exceed ${errorValue?.max}`;
            case 'mismatch':
                return this.PASSWORD.MATCH;
            default:
                return this.REQUIRED.DEFAULT;
        }
    }

    /**
     * Get required message based on control name
     */
    private getRequiredMessage(controlName: string): string {
        const messageMap: { [key: string]: string } = {
            fullName: this.REQUIRED.NAME,
            ownerFullName: this.REQUIRED.NAME,
            name: this.REQUIRED.NAME,
            email: this.REQUIRED.EMAIL,
            ownerEmail: this.REQUIRED.EMAIL,
            phone: this.REQUIRED.PHONE,
            ownerPhone: this.REQUIRED.PHONE,
            password: this.REQUIRED.PASSWORD,
            newPassword: this.REQUIRED.PASSWORD,
            tempPassword: 'Temporary password is required',
            confirmPassword: this.REQUIRED.CONFIRM_PASSWORD,
            termsAccepted: this.REQUIRED.TERMS,
            hostelName: this.BUSINESS.HOSTEL_NAME,
            hostelType: this.BUSINESS.HOSTEL_TYPE,
            addressLine1: this.BUSINESS.ADDRESS,
            city: this.BUSINESS.CITY,
            state: this.BUSINESS.STATE,
            pincode: this.BUSINESS.PINCODE,
            propertyType: this.BUSINESS.PROPERTY_TYPE
        };

        return messageMap[controlName] || this.REQUIRED.DEFAULT;
    }

    /**
     * Get pattern error message based on control name
     */
    private getPatternMessage(controlName: string): string {
        const messageMap: { [key: string]: string } = {
            phone: this.FORMAT.PHONE,
            ownerPhone: this.FORMAT.PHONE,
            email: this.FORMAT.EMAIL,
            ownerEmail: this.FORMAT.EMAIL,
            aadharNumber: this.FORMAT.AADHAR_FORMAT,
            panNumber: this.FORMAT.PAN,
            pincode: this.FORMAT.PINCODE,
            fssaiNumber: this.FORMAT.FSSAI,
            ifscCode: this.FORMAT.IFSC,
            accountNumber: this.FORMAT.ACCOUNT_NUMBER,
            gstin: this.FORMAT.GSTIN,
            newPassword: this.PASSWORD.STRONG,
            password: this.PASSWORD.STRONG
        };

        return messageMap[controlName] || 'Invalid format';
    }
}
