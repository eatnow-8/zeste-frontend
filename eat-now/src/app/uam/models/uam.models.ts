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

/** UAM UserCreateRequest (strict: only these fields). clientId/childClientId are honoured for platform callers. */
export interface UamUserCreateRequest {
    username: string;
    email: string;
    roleNames: string[];
    clientId?: string;
    childClientId?: string;
}

/** UAM UserUpdateRequest (strict). username/email must not be sent: UAM refuses to change them. */
export interface UamUserUpdateRequest {
    id: string;
    roleNames?: string[];
    active?: boolean;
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

/**
 * privileges/get-all page. The v2 spec returns `records`/`totalCount`; older builds return
 * `content`/`totalElements`, so both are optional and read through `UamService.getAllPrivilegesList`.
 */
export interface UamPrivilegeResponse {
    data: {
        content?: UamPrivilege[];
        records?: UamPrivilege[];
        page: number;
        size: number;
        totalElements?: number;
        totalCount?: number;
        totalPages?: number;
    };
    totalCount?: number;
    message: string;
    status: number;
    success: boolean;
}

/** POST /uam/privileges/create (CEO only). `code` is MODULE:ACTION. */
export interface UamPrivilegeCreateRequest {
    code: string;
    api?: string;
    method?: string;
    description?: string;
}

/** POST /uam/privileges/update (CEO only). */
export interface UamPrivilegeUpdateRequest extends UamPrivilegeCreateRequest {
    privilegeId: string;
}

export interface UamPrivilegeSaveResponse {
    success: boolean;
    message?: string;
    data?: Partial<UamPrivilege>;
    status?: number;
}

/** Text limits mirrored from the server. */
export const UAM_NAME_MAX = 100;
export const UAM_EMAIL_MAX = 100;
export const UAM_DESCRIPTION_MAX = 5000;
/** MODULE:ACTION, upper-case letters, digits and underscores. */
export const PRIVILEGE_CODE_PATTERN = /^[A-Z][A-Z0-9_]*:[A-Z][A-Z0-9_]*$/;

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
