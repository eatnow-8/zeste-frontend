/**
 * Client Onboarding Models
 * Contains interfaces for client/hostel onboarding request/response
 */

/**
 * Hostel Type Enum
 */
export type HostelType = 'BOYS' | 'GIRLS' | 'CO_ED';

/**
 * Property Ownership Type Enum
 */
export type PropertyOwnership = 'OWNED' | 'RENTED' | 'LEASED';

/**
 * Client Onboarding Request Object
 * Data required for hostel/client registration
 */
export interface ClientOnboardingRequest {
    requestObject: {
        // Owner Details
        ownerFullName: string;
        ownerEmail: string;
        ownerPhone: string;
        aadharNumber?: string;
        panNumber?: string;

        // Hostel Details
        hostelName: string;
        hostelType: HostelType;
        addressLine1: string;
        addressLine2?: string;
        city: string;
        state: string;
        pincode: string;
        hostelPhotos?: string[];

        // Parent Account (for branches)
        parentClientId?: string;

        // Branch
        doYouHaveBranch: boolean;

        // Property & License
        propertyOwnership: PropertyOwnership;
        foodLicenseFssai?: string;

        // Terms
        termsAndConditionsAccepted: boolean;
        acknowledgementVersion?: number;
    };
}

/**
 * Client Onboarding Response Data
 * Detailed data returned from the create/get API
 */
export interface ClientOnboardingResponseData {
    id?: string;
    clientId?: string;
    hostelName?: string;
    hostelType?: string;
    ownerFullName?: string;
    ownerEmail?: string;
    ownerPhone?: string;
    aadharNumber?: string;
    panNumber?: string;
    addressLine1?: string;
    addressLine2?: string;
    city?: string;
    state?: string;
    pincode?: string;
    propertyOwnership?: string;
    foodLicenseFssai?: string | null;
    hostelPhotos?: string[];
    termsAndConditionsAccepted?: boolean;
    acknowledgementVersion?: number;
    parentClientId?: string | null;
    childClientId?: string | null;
    doYouHaveBranch?: boolean;
    emailVerified?: boolean;
    paymentGatewayEnabled?: boolean;
    active?: boolean;
    createdAt?: string;
    createdBy?: string;
    updatedAt?: string;
    token?: string; // Optional: returned if auto-login is enabled
    forcePasswordChange?: boolean;
    status?: string | number;
    message?: string;
    simulatedOccupancy?: string;
    simulatedOccupancyPercent?: number;
    simulatedRevenue?: string;
}

/**
 * Get All Onboardings Request
 */
export interface GetAllOnboardingRequest {
    preference: string;
    requestObject: {
        page: number;
        size: number;
    };
}

/**
 * Get All Onboardings Response
 */
export interface GetAllOnboardingResponseData {
    records: ClientOnboardingResponseData[];
    totalCount: number;
    page: number;
    size: number;
    totalPages?: number;
}

export type ClientOnboardingResponse = ApiBaseResponse<ClientOnboardingResponseData | null>;
export type GetAllOnboardingResponse = ApiBaseResponse<GetAllOnboardingResponseData | null>;

/**
 * API Base Response
 * Standard API response wrapper
 */
export interface ApiBaseResponse<T> {
    data: T;
    message: string;
    status: number;
    success: boolean;
}

/**
 * Client Onboarding Update Request
 * zestecore looks the record up by `id` and applies only the fields below
 * (ClientOnboardingServiceImpl.update). Owner email cannot change.
 */
export interface ClientOnboardingUpdateRequest {
    requestObject: {
        id: string;
        ownerFullName?: string;
        ownerPhone?: string;
        hostelName?: string;
        city?: string;
        state?: string;
        pincode?: string;
        doYouHaveBranch?: boolean;
        addressLine1?: string;
        hostelType?: string;
        propertyOwnership?: string;
        /** '' clears it. */
        foodLicenseFssai?: string;
        /** Sent only when the box was ticked on this visit. */
        acknowledgementVersion?: number;
        /** Keys from /files/upload; the full list replaces the saved one. */
        hostelPhotos?: string[];
    };
}


/**
 * Client Onboarding Inquiry Request
 */
export interface ClientOnboardingInquiryRequest {
    requestObject: {
        id: string;
    };
}

export type ClientOnboardingSingleResponse = ApiBaseResponse<ClientOnboardingResponseData>;

