export enum APIPath {
    OUTLET_ONB = "/outlet/save",
    REFRESH_TOKEN = "VCBHBHB",
    USER_VALIDATION = "/api/eatnow/uam/users/uservalidation",
    USER_LOGIN = "/api/eatnow/uam/users/login",

    // Authentication - UAM
    AUTH_LOGIN = "/auth/login",
    AUTH_LOGOUT = "/auth/logout",
    AUTH_CHANGE_PASSWORD = "/auth/change-password",
    UAM_USERS_GET_ALL = "/users/get-all",
    UAM_USERS_CREATE = "/users/create",
    UAM_USERS_UPDATE = "/users/update",
    UAM_USERS_INQUIRY = "/users/inquiry",
    UAM_ROLES_GET_ALL = "/roles/get-all",
    UAM_ROLES_CREATE = "/roles/create",
    UAM_ROLES_UPDATE = "/roles/update",
    UAM_ROLES_INQUIRY = "/roles/inquiry",
    UAM_PRIVILEGES_GET_ALL = "/privileges/get-all",

    // Client Onboarding - Zeste Core
    CLIENT_ONBOARDING_CREATE = "/zestecore/onboarding/create",
    CLIENT_ONBOARDING_UPDATE = "/zestecore/onboarding/update",
    CLIENT_ONBOARDING_INQUIRY = "/zestecore/onboarding/get",
    CLIENT_ONBOARDING_UPLOAD_PHOTOS = "/zestecore/onboarding/upload-photos",
    CLIENT_ONBOARDING_UPLOAD_DOCUMENT = "/zestecore/onboarding/upload-document",
    CLIENT_ONBOARDING_GET_ALL = "/zestecore/onboarding/all",

    // CATEGORY
    CREATE_CATEGORY = "/category/save",
    UPDATE_CATEGORY = "/category/update",
    GETALL_CATEGORY = "/category/getAll",
    INQ_CATEGORY = "/category/findById",

    // MENU
    CREATE_MENU = "/menu/v1/save",
    UPDATE_MENU = "/menu/v1/update",
    GETALL_MENU = "/menu/v1/getAll",
    INQ_CMENU = "/menu/v1/findById",

    // AREA
    CREATE_AREA = "/area/save",
    UPDATE_AREA = "/area/update",
    GETALL_AREA = "/area/getAll",
    INQ_AREA = "/area/findById",


    // TABLE
    CREATE_TABLE = "/table/save",
    UPDATE_TABLE = "/table/update",
    GETALL_TABLE = "/table/getAll",
    INQ_TABLE = "/table/findById",

    // INVENTORY
    CREATE_INVENTORY = "/inventory/save",
    UPDATE_INVENTORY = "/inventory/update",
    GETALL_INVENTORY = "/inventory/getAllByOutlet",
    INQ_INVENTORY = "/inventory/findById",

    // STOCK MOVEMENT
    CREATE_STOCK_MOVEMENT = "/stock/save",
    UPDATE_STOCK_MOVEMENT = "/stock/update",
    GETALL_STOCK_MOVEMENT = "/stock/getAllByOutlet",
    INQ_STOCK_MOVEMENT = "/stock/findById",

    // FLOOR
    CREATE_FLOOR = "/zestecore/floors/create",
    UPDATE_FLOOR = "/zestecore/floors/update",
    GETALL_FLOOR = "/zestecore/floors/all",
    SEARCH_FLOOR = "/zestecore/floors/search",

    // ROOM TYPE
    ROOM_TYPE_CREATE = "/zestecore/room-types/create",
    ROOM_TYPE_UPDATE = "/zestecore/room-types/update",
    ROOM_TYPE_GET_ALL = "/zestecore/room-types/all",
    ROOM_TYPE_SEARCH = "/zestecore/room-types/search",

    // AMENITIES
    AMENITY_CREATE = "/zestecore/amenities/create",
    AMENITY_UPDATE = "/zestecore/amenities/update",
    AMENITY_GET_ALL = "/zestecore/amenities/all",
    AMENITY_SEARCH = "/zestecore/amenities/search",

    // ROOMS
    ROOM_CREATE = "/zestecore/rooms/create",
    ROOM_UPDATE = "/zestecore/rooms/update",
    ROOM_GET_ALL = "/zestecore/rooms/all",
    ROOM_SEARCH = "/zestecore/rooms/search",

    // BEDS
    BED_GET_ALL = "/zestecore/beds/all",
    BED_UPDATE = "/zestecore/beds/update",
    BED_SEARCH = "/zestecore/beds/search",

    // MEAL TYPE
    MEAL_TYPE_SAVE = "/zestecore/mealtype/save",
    MEAL_TYPE_UPDATE = "/zestecore/mealtype/update",
    MEAL_TYPE_LIST = "/zestecore/mealtype/list",
    MEAL_TYPE_INQUIRY = "/zestecore/mealtype/inquiry",

    // MENU ITEM
    MENU_ITEM_SAVE = "/zestecore/menuitem/save",
    MENU_ITEM_UPDATE = "/zestecore/menuitem/update",
    MENU_ITEM_LIST = "/zestecore/menuitem/list",
    MENU_ITEM_INQUIRY = "/zestecore/menuitem/inquiry",

    // HOSTEL MENU (Weekly/Date)
    HOSTEL_MENU_SAVE = "/zestecore/hostelmenu/save",
    HOSTEL_MENU_LIST = "/zestecore/hostelmenu/list",
    HOSTEL_MENU_INQUIRY = "/zestecore/hostelmenu/inquiry",
    HOSTEL_MENU_SEARCH = "/zestecore/hostelmenu/search",
    HOSTEL_MENU_UPDATE = "/zestecore/hostelmenu/update",

    // TENANTS
    TENANT_CREATE = "/zestecore/tenants/create",
    TENANT_INQUIRY = "/zestecore/tenants/inquiry",
    TENANT_LIST = "/zestecore/tenants/list",
    TENANT_UPDATE = "/zestecore/tenants/update",
    TENANT_SEARCH = "/zestecore/tenants/search",
}