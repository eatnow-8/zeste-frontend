/**
 * UAM (User Access Management) Models
 * Defines structures for Users, Roles, and Privileges
 */

export interface UamRequest {
    preference?: string;
    requestObject: {
        page: number;
        size: number;
    };
}

export interface UamResponse<T> {
    data: {
        content: T[];
        page: number;
        size: number;
        totalElements: number;
        totalPages: number;
    };
    message: string;
    status: number;
    success: boolean;
}

export interface UamUser {
    id?: string;
    username: string;
    email: string;
    active?: boolean;
    clientId: string;
    childClientId?: string;
    roleNames: string[];
    firstTimeLogin?: boolean;
    forcePasswordChange?: boolean;
    createdAt?: string;
    updatedAt?: string | null;
    lastSuccessLogin?: string | null;
    password?: string;
}

export interface UamUserInquiryRequest {
    requestObject: {
        filters: {
            username?: string;
            email?: string;
        };
        page: number;
        size: number;
    };
}

export interface UamUserInquiryByIdRequest {
    requestObject: {
        id: string;
    };
}

export interface UamSingleUserResponse {
    data: UamUser;
    message: string;
    status: number;
    success: boolean;
}

export interface UamRole {
    id?: string;
    roleName: string;
    description: string;
    privilegeIds: string[];
    clientId?: string;
    childClientId?: string | null;
}

export interface UamRoleInquiryByIdRequest {
    requestObject: {
        id: string;
    };
}

export interface UamPrivilege {
    id: string;
    privilegeId: string;
    code: string;
    description: string;
    method: string;
    api: string;
}

export type GetAllUsersResponse = UamResponse<UamUser>;
export type GetAllRolesResponse = UamResponse<UamRole>;

export interface UamPrivilegeResponse {
    data: {
        content: UamPrivilege[];
        page: number;
        size: number;
        totalElements: number;
        totalPages: number;
    };
    message: string;
    status: number;
    success: boolean;
}

export interface UamSingleRoleResponse {
    data: UamRole;
    message: string;
    status: number;
    success: boolean;
}

export interface UamLogoutRequest {
    requestObject: {
        username: string;
    };
}

export interface UamLogoutResponse {
    message: string;
    status: number;
    success: boolean;
}
