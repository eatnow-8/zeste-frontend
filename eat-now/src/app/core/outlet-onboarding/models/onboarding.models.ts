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
    parentClientId?: string | null;
    childClientId?: string | null;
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

export interface FileUploadResponse {
    data: {
        fileUrl: string;
        fileName: string;
    } | null;
    message: string;
    status: number;
    success: boolean;
}

/**
 * Client Onboarding Update Request
 */
export interface ClientOnboardingUpdateRequest {
    requestObject: {
        clientId: string;
        hostelName: string;
        hostelType: HostelType;
        ownerFullName: string;
        ownerEmail: string;
        ownerPhone: string;
        aadharNumber?: string;
        panNumber?: string;
        addressLine1: string;
        addressLine2?: string;
        city: string;
        state: string;
        pincode: string;
        propertyOwnership: PropertyOwnership;
        foodLicenseFssai?: string;
        hostelPhotos?: string[];
        termsAndConditionsAccepted: boolean;
    };
}


/**
 * Client Onboarding Inquiry Request
 */
export interface ClientOnboardingInquiryRequest {
    requestObject: {
        id?: string;
        clientId?: string;
    };
}

export type ClientOnboardingSingleResponse = ApiBaseResponse<ClientOnboardingResponseData>;

