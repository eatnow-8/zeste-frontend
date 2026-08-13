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

    // INVENTORY MANAGEMENT - WAREHOUSE
    INV_WAREHOUSE_CREATE = "/api/v1/inv/warehouse/create",
    INV_WAREHOUSE_UPDATE = "/api/v1/inv/warehouse/update",
    INV_WAREHOUSE_GET_ALL = "/api/v1/inv/warehouse/get-all",
    INV_WAREHOUSE_INQUIRY = "/api/v1/inv/warehouse/inquiry",
    INV_WAREHOUSE_SEARCH = "/api/v1/inv/warehouse/search",

    // INVENTORY MANAGEMENT - PURCHASE ORDERS
    INV_PURCHASE_ORDER_CREATE = "/api/v1/inv/purchase-order/create",
    INV_PURCHASE_ORDER_UPDATE = "/api/v1/inv/purchase-order/update",
    INV_PURCHASE_ORDER_GET_ALL = "/api/v1/inv/purchase-order/get-all",
    INV_PURCHASE_ORDER_INQUIRY = "/api/v1/inv/purchase-order/inquiry",
    INV_PURCHASE_ORDER_SEARCH = "/api/v1/inv/purchase-order/search",
    INV_PURCHASE_ORDER_REQUEST_PARTIAL = "/api/v1/inv/purchase-order/request-partial-fulfillment",
    INV_PURCHASE_ORDER_APPROVE_FULFILLMENT = "/api/v1/inv/purchase-order/approve-fulfillment-request",
    INV_PURCHASE_ORDER_VENDOR_UPDATE = "/api/v1/inv/purchase-order/vendor-update",

    // INVENTORY MANAGEMENT - ITEM TYPE
    INV_ITEM_TYPE_CREATE = "/api/v1/inv/item-type/create",
    INV_ITEM_TYPE_UPDATE = "/api/v1/inv/item-type/update",
    INV_ITEM_TYPE_GET_ALL = "/api/v1/inv/item-type/get-all",
    INV_ITEM_TYPE_INQUIRY = "/api/v1/inv/item-type/inquiry",
    INV_ITEM_TYPE_SEARCH = "/api/v1/inv/item-type/search",

    // INVENTORY MANAGEMENT - ITEM
    INV_ITEM_CREATE = "/api/v1/inv/item/create",
    INV_ITEM_UPDATE = "/api/v1/inv/item/update",
    INV_ITEM_GET_ALL = "/api/v1/inv/item/get-all",
    INV_ITEM_INQUIRY = "/api/v1/inv/item/inquiry",
    INV_ITEM_SEARCH = "/api/v1/inv/item/search",
    INV_ITEM_DELETE = "/api/v1/inv/item/delete",

    // INVENTORY MANAGEMENT - STOCK
    INV_STOCK_CREATE = "/api/v1/inv/stock/create",
    INV_STOCK_UPDATE = "/api/v1/inv/stock/update",
    INV_STOCK_GET_ALL = "/api/v1/inv/stock/get-all",
    INV_STOCK_INQUIRY = "/api/v1/inv/stock/inquiry",
    INV_STOCK_SEARCH = "/api/v1/inv/stock/search",

    // INVENTORY MANAGEMENT - STOCK MOVEMENT
    INV_STOCK_MOVEMENT_MOVE = "/api/v1/inv/stock-movement/move",
    INV_STOCK_MOVEMENT_UPDATE_STATUS = "/api/v1/inv/stock-movement/update-status",
    INV_STOCK_MOVEMENT_GET_ALL = "/api/v1/inv/stock-movement/get-all",
    INV_STOCK_MOVEMENT_INQUIRY = "/api/v1/inv/stock-movement/inquiry",
    INV_STOCK_MOVEMENT_SEARCH = "/api/v1/inv/stock-movement/search",

    // INVENTORY MANAGEMENT - OUT OF STOCK
    INV_OUT_OF_STOCK_UPDATE = "/api/v1/inv/out-of-stock/update",
    INV_OUT_OF_STOCK_GET_ALL = "/api/v1/inv/out-of-stock/get-all",
    INV_OUT_OF_STOCK_INQUIRY = "/api/v1/inv/out-of-stock/inquiry",
    INV_OUT_OF_STOCK_SEARCH = "/api/v1/inv/out-of-stock/search",

    // INVENTORY MANAGEMENT - LEFTOVER PURCHASE ORDER
    INV_LEFTOVER_PO_GET_ALL = "/api/v1/inv/leftover-purchase-order/get-all",
    INV_LEFTOVER_PO_INQUIRY = "/api/v1/inv/leftover-purchase-order/inquiry",
    INV_LEFTOVER_PO_SEARCH = "/api/v1/inv/leftover-purchase-order/search",

    // INVENTORY MANAGEMENT - PARTIAL PURCHASE ORDER
    INV_PARTIAL_PO_GET_ALL = "/api/v1/inv/partial-purchase-order/get-all",
    INV_PARTIAL_PO_INQUIRY = "/api/v1/inv/partial-purchase-order/inquiry",
    INV_PARTIAL_PO_SEARCH = "/api/v1/inv/partial-purchase-order/search",

    // INVENTORY MANAGEMENT - VENDOR
    INV_VENDOR_CREATE = "/api/v1/inv/vendor/create",
    INV_VENDOR_UPDATE = "/api/v1/inv/vendor/update",
    INV_VENDOR_GET_ALL = "/api/v1/inv/vendor/get-all",
    INV_VENDOR_INQUIRY = "/api/v1/inv/vendor/inquiry",
    INV_VENDOR_SEARCH = "/api/v1/inv/vendor/search",
    INV_VENDOR_DELETE = "/api/v1/inv/vendor/delete",

    // VENDOR MAPPING
    INV_VENDOR_MAPPING_SEARCH = "/api/v1/inv/vendor-mapping/search",

    // INVENTORY DASHBOARD
    INV_DASHBOARD_SUMMARY = "/api/v1/inv/dashboard/summary",
    INV_DASHBOARD_RECENT_PURCHASE_ORDERS = "/api/v1/inv/dashboard/recent-purchase-orders",

    // VENDOR DASHBOARD
    VENDOR_DASHBOARD_SUMMARY = "/api/v1/inv/vendor-dashboard/summary",
    VENDOR_DASHBOARD_RECENT_ORDERS = "/api/v1/inv/vendor-dashboard/recent-orders",
    VENDOR_DASHBOARD_STATUS_BREAKDOWN = "/api/v1/inv/vendor-dashboard/status-breakdown",
    VENDOR_DASHBOARD_PARTIAL_ORDERS = "/api/v1/inv/vendor-dashboard/partial-orders",
    VENDOR_DASHBOARD_ITEM_MAPPINGS = "/api/v1/inv/vendor-dashboard/item-mappings",

    // ANNOUNCEMENTS
    ANNOUNCEMENT_CREATE = "/zestecore/announcements/create",
    ANNOUNCEMENT_UPDATE = "/zestecore/announcements/update",
    ANNOUNCEMENT_GET_ALL = "/zestecore/announcements/all",
    ANNOUNCEMENT_SEARCH = "/zestecore/announcements/search",
    ANNOUNCEMENT_INQUIRY = "/zestecore/announcements/inquiry",
    ANNOUNCEMENT_CANCEL = "/zestecore/announcements/cancel",
    ANNOUNCEMENT_DASHBOARD = "/zestecore/announcements/dashboard",

    // DASHBOARD
    DASHBOARD_SUMMARY = "/zestecore/dashboard/summary",
    DASHBOARD_RECENT_PAYMENTS = "/zestecore/dashboard/recent-payments",
    EXECUTIVE_DASHBOARD_SUMMARY = "/zestecore/dashboard/executive/summary",
    EXECUTIVE_DASHBOARD_TRANSACTIONS = "/zestecore/dashboard/executive/transactions",

    // SYSTEM CONFIG
    SYSTEM_CONFIG_GET = "/zestecore/system-config/get",
    SYSTEM_CONFIG_SAVE = "/zestecore/system-config/save",
    SYSTEM_CONFIG_INQUIRY = "/zestecore/system-config/inquiry",
    SYSTEM_CONFIG_UPDATE = "/zestecore/system-config/update",
    SYSTEM_CONFIG_PWA_MANIFEST = "/zestecore/system-config/pwa/manifest",

    // PACKAGES & SUBSCRIPTIONS
    PACKAGE_SAVE = "/subscriptioncore/packages/save",
    PACKAGE_UPDATE = "/subscriptioncore/packages/update",
    PACKAGE_INQUIRY = "/subscriptioncore/packages/inquiry",
    PACKAGE_DELETE = "/subscriptioncore/packages/delete",
    PACKAGE_ALL = "/subscriptioncore/packages/all",
    PACKAGE_SEARCH = "/subscriptioncore/packages/search",
    PLANS_AVAILABLE = "/subscriptioncore/plans/available",
    SUBSCRIPTION_QUOTE = "/subscriptioncore/subscriptions/quote",
    SUBSCRIPTION_CURRENT = "/subscriptioncore/subscriptions/current",
    SUBSCRIPTION_CREATE = "/subscriptioncore/subscriptions/create",
    SUBSCRIPTION_VERIFY = "/subscriptioncore/subscriptions/payments/verify",
    SUBSCRIPTION_ALL = "/subscriptioncore/subscriptions/all",

    // WHATSAPP ADDONS
    WHATSAPP_ADDONS_AVAILABLE = "/subscriptioncore/packages/addons/available",
    WHATSAPP_ADDONS_PURCHASE = "/subscriptioncore/packages/addons/purchase",

    // REPORTS
    ZESTE_REPORTS_GENERATE = "/zestecore/reports/generate",
    INV_REPORTS_GENERATE = "/api/v1/inv/reports/generate",

    // FINANCIAL TRANSACTIONS
    FINANCIAL_TX_CREATE = "/zestecore/financial-transactions/create",
    FINANCIAL_TX_UPDATE = "/zestecore/financial-transactions/update",
    FINANCIAL_TX_DELETE = "/zestecore/financial-transactions/delete",
    FINANCIAL_TX_GET_ALL = "/zestecore/financial-transactions/all",
    FINANCIAL_TX_SEARCH = "/zestecore/financial-transactions/search",
    FINANCIAL_TX_INQUIRY = "/zestecore/financial-transactions/inquiry",
    FINANCIAL_TX_DASHBOARD = "/zestecore/financial-transactions/dashboard",
    FINANCIAL_TX_MONTHLY_SUMMARY = "/zestecore/financial-transactions/monthly-summary",
    FINANCIAL_TX_CATEGORY_SUMMARY = "/zestecore/financial-transactions/category-summary",
}