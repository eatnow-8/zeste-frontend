import { Injectable } from '@angular/core';

/**
 * Validation Patterns Service
 * Centralized service for all form validation patterns
 * Following Indian market standards and coding best practices
 */
@Injectable({
    providedIn: 'root'
})
export class ValidationPatternsService {

    /**
     * Phone Number Patterns
     */
    readonly PHONE = {
        // Indian mobile: 10 digits starting with 6-9
        INDIAN_MOBILE: /^[6-9]\d{9}$/,
        // International format with country code
        INTERNATIONAL: /^\+?[1-9]\d{1,14}$/,
        // Landline with STD code
        LANDLINE: /^0\d{2,4}-?\d{6,8}$/
    };

    /**
     * Email Patterns
     */
    readonly EMAIL = {
        // Standard email pattern
        STANDARD: /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/,
        // Business email (no free email providers)
        BUSINESS: /^[a-zA-Z0-9._%+\-]+@(?!gmail|yahoo|hotmail|outlook)[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/
    };

    /**
     * Identity Document Patterns (India)
     */
    readonly IDENTITY = {
        // Aadhar: 12 digits, first digit must be 2-9 (with optional spaces: XXXX XXXX XXXX)
        AADHAR: /^[2-9]\d{3}\s?\d{4}\s?\d{4}$/,
        // Aadhar without spaces, first digit must be 2-9
        AADHAR_PLAIN: /^[2-9]\d{11}$/,
        // PAN: 5 letters, 4 digits, 1 letter (ABCDE1234F)
        PAN: /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/i,
        // GSTIN: 15 alphanumeric characters
        GSTIN: /^\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}[Z]{1}[A-Z\d]{1}$/i,
        // Passport: 1 letter, 7 digits
        PASSPORT: /^[A-Z]{1}\d{7}$/i,
        // Voter ID
        VOTER_ID: /^[A-Z]{3}\d{7}$/i
    };

    /**
     * Address Patterns
     */
    readonly ADDRESS = {
        // Indian Pincode: 6 digits, the first is never 0
        PINCODE: /^[1-9]\d{5}$/,
        // US Zip Code
        ZIP_CODE: /^\d{5}(-\d{4})?$/
    };

    /**
     * License Patterns
     */
    readonly LICENSE = {
        // FSSAI: 14 digits
        FSSAI: /^\d{14}$/,
        // Trade License
        TRADE_LICENSE: /^[A-Z0-9]{6,20}$/
    };

    /**
     * Name Patterns
     */
    readonly NAME = {
        // Letters of any script (Hindi, Telugu...), so residents' real names are accepted. Full name: letters, spaces, dots, apostrophes
        FULL_NAME: /^[\p{L}\p{M}\s'.]+$/u,
        // Name without special chars
        SIMPLE_NAME: /^[\p{L}\p{M}\s]+$/u,
        // One person's name: letters of any script, spaces, dots, apostrophes and hyphens
        PERSON_NAME: /^(?=.*\p{L})[\p{L}\p{M}\s'’.-]+$/u,
        // Business name: allows alphanumeric, spaces, some special chars
        BUSINESS_NAME: /^[\p{L}\p{M}0-9\s&.,'-]+$/u
    };

    /**
     * Password Patterns
     */
    readonly PASSWORD = {
        // Strong: 8+ chars, 1 uppercase, 1 lowercase, 1 digit, 1 special
        STRONG: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#])[A-Za-z\d@$!%*?&#]{8,}$/,
        // Medium: 6+ chars, 1 letter, 1 digit
        MEDIUM: /^(?=.*[a-zA-Z])(?=.*\d)[A-Za-z\d@$!%*?&#]{6,}$/,
        // Basic: at least 8 characters
        BASIC: /^.{8,}$/
    };

    /**
     * Financial Patterns
     */
    readonly FINANCIAL = {
        // Bank Account Number (9-18 digits)
        ACCOUNT_NUMBER: /^\d{9,18}$/,
        // IFSC Code
        IFSC: /^[A-Z]{4}0[A-Z0-9]{6}$/,
        // UPI ID
        UPI: /^[a-zA-Z0-9._\-]+@[a-zA-Z]{3,}$/
    };

    /**
     * URL Patterns
     */
    readonly URL = {
        // Standard URL
        WEB: /^(https?:\/\/)?([\da-z.\-]+)\.([a-z.]{2,6})([\/\w .\-]*)*\/?$/,
        // Google Maps link
        GOOGLE_MAPS: /^https?:\/\/(www\.)?(google\.(com|co\.[a-z]{2})\/maps|goo\.gl\/maps|maps\.google\.com)/
    };

    /**
     * Get pattern by key path (e.g., 'PHONE.INDIAN_MOBILE')
     */
    getPattern(path: string): RegExp | null {
        const keys = path.split('.');
        let result: any = this;
        for (const key of keys) {
            if (result[key] !== undefined) {
                result = result[key];
            } else {
                return null;
            }
        }
        return result instanceof RegExp ? result : null;
    }

    /**
     * Validate value against pattern
     */
    validate(value: string, pattern: RegExp): boolean {
        if (!value) return false;
        return pattern.test(value);
    }
}
