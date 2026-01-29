/**
 * UAM (User Access Management) Models
 * Defines structures for Users, Roles, and Privileges
 */

export interface UamRequest {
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
    id: string;
    username: string;
    email: string;
    active: boolean;
    clientId: string;
    roleNames: string[];
    firstTimeLogin: boolean;
    forcePasswordChange: boolean;
    createdAt: string;
    updatedAt?: string | null;
    lastSuccessLogin?: string | null;
    password?: string;
}

export interface UamRole {
    id: string;
    roleName: string;
    description: string;
    privilegeIds: string[];
}

export type GetAllUsersResponse = UamResponse<UamUser>;
export type GetAllRolesResponse = UamResponse<UamRole>;
