/**
 * Branch Configuration Models
 * Models for handling parent-child hostel hierarchy and branch management
 */

/**
 * Branch Onboarding Request
 * Used when parent adds a child/branch hostel
 */
export interface BranchOnboardingRequest {
    requestObject: {
        parentClientId: string;
        hostelName: string;
        hostelType: string;
        addressLine1: string;
        addressLine2?: string;
        landmark?: string;
        city: string;
        state: string;
        pincode: string;
        contactEmail?: string;
        googleMapsLink?: string;
        managerName?: string;
        managerPhone?: string;
        managerEmail?: string;
    };
}

/**
 * Branch Onboarding Response
 */
export interface BranchOnboardingResponse {
    data: {
        childId: string;
        hostelName: string;
        message?: string;
    } | null;
    message: string;
    status: number;
    success: boolean;
}

/**
 * Client Configuration
 * Stores whether client has branches
 */
export interface ClientConfiguration {
    clientId: string;
    hasBranches: boolean;
    createdAt?: Date;
    updatedAt?: Date;
}

/**
 * Request to update client branch configuration
 */
export interface UpdateClientConfigRequest {
    requestObject: {
        clientId: string;
        hasBranches: boolean;
    };
}

/**
 * Response for client configuration
 */
export interface ClientConfigResponse {
    data: ClientConfiguration | null;
    message: string;
    status: number;
    success: boolean;
}

/**
 * Get all branches request
 */
export interface GetAllBranchesRequest {
    requestObject: {
        parentClientId: string;
        page: number;
        size: number;
    };
}

/**
 * Branch data for listing
 */
export interface BranchData {
    /** client_onboarding record id (for /onboarding/get and /onboarding/update). */
    id?: string;
    /** Branch childClientId. */
    childId: string;
    hostelName: string;
    hostelType: string;
    city: string;
    state: string;
    managerName?: string;
    managerPhone?: string;
    status: string;
    createdAt: Date;
}

/**
 * Get all branches response
 */
export interface GetAllBranchesResponse {
    data: {
        branches: BranchData[];
        totalElements: number;
        totalPages: number;
        currentPage: number;
    } | null;
    message: string;
    status: number;
    success: boolean;
}
