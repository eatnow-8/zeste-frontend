export enum APIPath {
    OUTLET_ONB = "/zestecore/outlet/save",

    // Authentication - UAM
    AUTH_LOGIN = "/auth/login",
    AUTH_LOGOUT = "/auth/logout",
    AUTH_CHANGE_PASSWORD = "/auth/change-password",
    AUTH_REFRESH_TOKEN = "/uam/auth/refresh-token",
    UAM_USERS_GET_ALL = "/users/get-all",
    UAM_USERS_CREATE = "/users/create",
    UAM_USERS_UPDATE = "/users/update",
    UAM_USERS_INQUIRY = "/users/inquiry",
    UAM_ROLES_GET_ALL = "/roles/get-all",
    UAM_ROLES_CREATE = "/roles/create",
    UAM_ROLES_UPDATE = "/roles/update",
    UAM_ROLES_INQUIRY = "/roles/inquiry",
    UAM_PRIVILEGES_GET_ALL = "/privileges/get-all",
    UAM_PRIVILEGES_SEARCH = "/privileges/inquiry",
    UAM_ROLES_SEARCH = "/roles/search",
    UAM_USERS_SEARCH = "/users/search",

    // Client Onboarding - Zeste Core
    CLIENT_ONBOARDING_CREATE = "/zestecore/onboarding/create",
    CLIENT_ONBOARDING_UPDATE = "/zestecore/onboarding/update",
    CLIENT_ONBOARDING_INQUIRY = "/zestecore/onboarding/get",
    CLIENT_ONBOARDING_UPLOAD_PHOTOS = "/zestecore/onboarding/upload-photos",
    CLIENT_ONBOARDING_UPLOAD_DOCUMENT = "/zestecore/onboarding/upload-document",
    CLIENT_ONBOARDING_GET_ALL = "/zestecore/onboarding/all",
    CLIENT_ONBOARDING_SEARCH = "/zestecore/onboarding/search",

    // CATEGORY
    CREATE_CATEGORY = "/zestecore/category/save",
    UPDATE_CATEGORY = "/zestecore/category/update",
    GETALL_CATEGORY = "/zestecore/category/getAll",
    INQ_CATEGORY = "/zestecore/category/findById",

    // MENU
    CREATE_MENU = "/zestecore/menu/v1/save",
    UPDATE_MENU = "/zestecore/menu/v1/update",
    GETALL_MENU = "/zestecore/menu/v1/getAll",
    INQ_CMENU = "/zestecore/menu/v1/findById",

    // AREA
    CREATE_AREA = "/zestecore/area/save",
    UPDATE_AREA = "/zestecore/area/update",
    GETALL_AREA = "/zestecore/area/getAll",
    INQ_AREA = "/zestecore/area/findById",


    // TABLE
    CREATE_TABLE = "/zestecore/table/save",
    UPDATE_TABLE = "/zestecore/table/update",
    GETALL_TABLE = "/zestecore/table/getAll",
    INQ_TABLE = "/zestecore/table/findById",

    // INVENTORY
    CREATE_INVENTORY = "/zestecore/inventory/save",
    UPDATE_INVENTORY = "/zestecore/inventory/update",
    GETALL_INVENTORY = "/zestecore/inventory/getAllByOutlet",
    INQ_INVENTORY = "/zestecore/inventory/findById",

    // STOCK MOVEMENT
    CREATE_STOCK_MOVEMENT = "/zestecore/stock/save",
    UPDATE_STOCK_MOVEMENT = "/zestecore/stock/update",
    GETALL_STOCK_MOVEMENT = "/zestecore/stock/getAllByOutlet",
    INQ_STOCK_MOVEMENT = "/zestecore/stock/findById",

    // FLOOR
    CREATE_FLOOR = "/zestecore/floors/create",
    UPDATE_FLOOR = "/zestecore/floors/update",
    GETALL_FLOOR = "/zestecore/floors/all",
    SEARCH_FLOOR = "/zestecore/floors/search",
    DELETE_FLOOR = "/zestecore/floors/delete",

    // ROOM TYPE
    ROOM_TYPE_CREATE = "/zestecore/room-types/create",
    ROOM_TYPE_UPDATE = "/zestecore/room-types/update",
    ROOM_TYPE_GET_ALL = "/zestecore/room-types/all",
    ROOM_TYPE_SEARCH = "/zestecore/room-types/search",
    ROOM_TYPE_DELETE = "/zestecore/room-types/delete",

    // AMENITIES
    AMENITY_CREATE = "/zestecore/amenities/create",
    AMENITY_UPDATE = "/zestecore/amenities/update",
    AMENITY_GET_ALL = "/zestecore/amenities/all",
    AMENITY_SEARCH = "/zestecore/amenities/search",
    AMENITY_DELETE = "/zestecore/amenities/delete",

    // ROOMS
    ROOM_CREATE = "/zestecore/rooms/create",
    ROOM_UPDATE = "/zestecore/rooms/update",
    ROOM_GET_ALL = "/zestecore/rooms/all",
    ROOM_SEARCH = "/zestecore/rooms/search",
    ROOM_DELETE = "/zestecore/rooms/delete",

    // BEDS
    BED_GET_ALL = "/zestecore/beds/all",
    BED_UPDATE = "/zestecore/beds/update",
    BED_SEARCH = "/zestecore/beds/search",

    // MEAL TYPE
    MEAL_TYPE_SAVE = "/zestecore/mealtype/save",
    MEAL_TYPE_UPDATE = "/zestecore/mealtype/update",
    MEAL_TYPE_LIST = "/zestecore/mealtype/list",
    MEAL_TYPE_INQUIRY = "/zestecore/mealtype/inquiry",
    MEAL_TYPE_SEARCH = "/zestecore/mealtype/search",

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

    // COMMUNICATION TEMPLATES
    SAVE_COMMUNICATION = "/communication/templates/save",
    GETALL_COMMUNICATION = "/communication/templates/all",
    INQUIRY_COMMUNICATION = "/communication/templates/by-id",
    DELETE_COMMUNICATION = "/communication/templates/delete",
    SEND_TEST_COMMUNICATION = "/communication/templates/send-test",
    OTP_SEND = "/zestecore/otp/send",
    OTP_VALIDATE = "/zestecore/otp/validate",

    // COMPLAINT TYPES
    COMPLAINT_TYPE_CREATE = "/zestecore/complainttypes/create",
    COMPLAINT_TYPE_UPDATE = "/zestecore/complainttypes/update",
    COMPLAINT_TYPE_INQUIRY = "/zestecore/complainttypes/inquiry",
    COMPLAINT_TYPE_GET_ALL = "/zestecore/complainttypes/all",
    COMPLAINT_TYPE_SEARCH = "/zestecore/complainttypes/search",
    COMPLAINT_TYPE_DELETE = "/zestecore/complainttypes/delete",

    // COMPLAINTS
    COMPLAINT_CREATE = "/zestecore/complaints/create",
    COMPLAINT_UPDATE = "/zestecore/complaints/update",
    COMPLAINT_INQUIRY = "/zestecore/complaints/inquiry",
    COMPLAINT_GET_ALL = "/zestecore/complaints/all",
    COMPLAINT_SEARCH = "/zestecore/complaints/search",

    // TENANT FEE LEDGER
    TENANT_FEE_LEDGER_INQUIRY = "/zestecore/tenant-fee-ledger/inquiry",
    TENANT_FEE_LEDGER_GET_ALL = "/zestecore/tenant-fee-ledger/all",
    TENANT_FEE_LEDGER_SEARCH = "/zestecore/tenant-fee-ledger/search",
    TENANT_FEE_LEDGER_UPDATE = "/zestecore/tenant-fee-ledger/update",

    // PAYMENTS
    PAYMENT_INITIATE = "/zestecore/payments/initiate",
    PAYMENT_INQUIRY = "/zestecore/payments/inquiry",
    PAYMENT_VERIFY = "/zestecore/payments/verify",
    PAYMENT_GET_ALL = "/zestecore/payments/all",
    PAYMENT_OFFLINE = "/zestecore/payments/offline",

    // FILES
    FILE_UPLOAD = "/zestecore/files/upload",
    FILE_DOWNLOAD = "/zestecore/files/download",

    // RAZORPAY VERIFICATION
    RAZORPAY_VERIFY = "/zestecore/onboarding/verify-razorpay",

    // STAFF
    STAFF_CREATE = "/zestecore/staff/create",
    STAFF_UPDATE = "/zestecore/staff/update",
    STAFF_GET_ALL = "/zestecore/staff/all",
    STAFF_SEARCH = "/zestecore/staff/search",
    STAFF_INQUIRY = "/zestecore/staff/inq",
    PAYMENT_GATEWAY_CREATE = "/zestecore/payment-gateway/create",
    PAYMENT_GATEWAY_GET = "/zestecore/payment-gateway/get",
    PAYMENT_GATEWAY_UPDATE = "/zestecore/payment-gateway/update",
}