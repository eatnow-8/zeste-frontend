export enum APIPath {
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
    UAM_PRIVILEGES_SEARCH = "/privileges/inquiry",
    UAM_ROLES_SEARCH = "/roles/search",
    UAM_USERS_SEARCH = "/users/search",

    // Client Onboarding - Zeste Core
    ACKNOWLEDGEMENT_GET = "/zestecore/acknowledgement/get",
    ACKNOWLEDGEMENT_ALL = "/zestecore/acknowledgement/all",
    ACKNOWLEDGEMENT_SAVE = "/zestecore/acknowledgement/save",
    CLIENT_ONBOARDING_CREATE = "/zestecore/onboarding/create",
    CLIENT_ONBOARDING_UPDATE = "/zestecore/onboarding/update",
    CLIENT_ONBOARDING_INQUIRY = "/zestecore/onboarding/get",
    CLIENT_ONBOARDING_GET_ALL = "/zestecore/onboarding/all",
    CLIENT_ONBOARDING_SEARCH = "/zestecore/onboarding/search",

    // CATEGORY (restaurant-era, no backend controller; still referenced by core/category-modal)
    CREATE_CATEGORY = "/zestecore/category/save",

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
    MEAL_TYPE_SEARCH = "/zestecore/mealtype/search",

    // MENU ITEM
    MENU_ITEM_SAVE = "/zestecore/menuitem/save",
    MENU_ITEM_UPDATE = "/zestecore/menuitem/update",
    MENU_ITEM_LIST = "/zestecore/menuitem/list",
    MENU_ITEM_INQUIRY = "/zestecore/menuitem/inquiry",
    MENU_ITEM_SEARCH = "/zestecore/menuitem/search",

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
    TENANT_DELETE = "/zestecore/tenants/delete",
    TENANT_SUMMARY = "/zestecore/tenants/summary",
    TENANT_PROFILE = "/zestecore/tenants/profile",
    SIGNUP_OTP_SEND = "/zestecore/signup/otp/send",
    SIGNUP_OTP_VERIFY = "/zestecore/signup/otp/verify",
    SIGNUP_APPLY = "/zestecore/signup/apply",
    SIGNUP_ACKNOWLEDGEMENT = "/zestecore/signup/acknowledgement",
    APPLICATIONS_ALL = "/zestecore/applications/all",
    APPLICATIONS_APPROVE = "/zestecore/applications/approve",
    APPLICATIONS_REJECT = "/zestecore/applications/reject",
    TENANT_IMPORT_TEMPLATE = "/zestecore/tenants/import/template",
    TENANT_IMPORT_RUN = "/zestecore/tenants/import/run",
    POLICE_VERIFICATION_LIST = "/zestecore/tenants/police-verification/all",
    POLICE_VERIFICATION_UPDATE = "/zestecore/tenants/police-verification/update",

    // STAYS: planned / actual check-out, manual check-in, bed availability, reservations
    STAY_CHECKOUT_REQUEST = "/zestecore/stays/checkout/request",
    STAY_CHECKOUT_CANCEL = "/zestecore/stays/checkout/cancel",
    STAY_CHECKOUT_COMPLETE = "/zestecore/stays/checkout/complete",
    STAY_CHECKOUT_LIST = "/zestecore/stays/checkout/list",
    STAY_CHECKIN_MARK = "/zestecore/stays/checkin/mark",
    STAY_BEDS = "/zestecore/stays/beds",
    RESERVATION_CREATE = "/zestecore/reservations/create",
    RESERVATION_LIST = "/zestecore/reservations/list",
    RESERVATION_CLOSE = "/zestecore/reservations/close",
    RESERVATION_ASSIGN = "/zestecore/reservations/assign",
    STAY_GUEST_CHECKIN = "/zestecore/stays/guest/check-in",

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

    // COMPLAINTS
    COMPLAINT_CREATE = "/zestecore/complaints/create",
    COMPLAINT_UPDATE = "/zestecore/complaints/update",
    COMPLAINT_INQUIRY = "/zestecore/complaints/inquiry",
    COMPLAINT_GET_ALL = "/zestecore/complaints/all",
    COMPLAINT_SEARCH = "/zestecore/complaints/search",

    // TENANT FEE LEDGER
    PAYMENT_SUMMARY = "/zestecore/payments/summary",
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
    PAYMENT_SEARCH = "/zestecore/payments/search",
    PAYMENT_RECEIPT = "/zestecore/payments/receipt",

    // SECURITY DEPOSITS
    DEPOSIT_GET = "/zestecore/deposits/get",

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
    STAFF_INQUIRY = "/zestecore/staff/inquiry",
    PAYMENT_GATEWAY_CREATE = "/zestecore/payment-gateway/create",
    PAYMENT_GATEWAY_GET = "/zestecore/payment-gateway/get",
    PAYMENT_GATEWAY_UPDATE = "/zestecore/payment-gateway/update",
    PLATFORM_GATEWAY_GET = "/subscriptioncore/platform-gateway/get",
    PLATFORM_GATEWAY_SAVE = "/subscriptioncore/platform-gateway/save",
    PLATFORM_BILLING_GET = "/subscriptioncore/platform-gateway/billing/get",
    PLATFORM_BILLING_SAVE = "/subscriptioncore/platform-gateway/billing/save",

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
    ANNOUNCEMENT_MARK_READ = "/zestecore/announcements/my/read",
    ANNOUNCEMENT_DASHBOARD = "/zestecore/announcements/dashboard",

    // DASHBOARD
    DASHBOARD_SUMMARY = "/zestecore/dashboard/summary",
    DASHBOARD_RECENT_PAYMENTS = "/zestecore/dashboard/recent-payments",

    // WHATSAPP INTEGRATION CONFIG
    WHATSAPP_CONFIG_SAVE = "/zestecore/whatsapp-config/save",
    WHATSAPP_CONFIG_GET = "/zestecore/whatsapp-config/get",

    // SYSTEM CONFIG
    SYSTEM_CONFIG_GET = "/zestecore/system-config/get",
    SYSTEM_CONFIG_SAVE = "/zestecore/system-config/save",
    SYSTEM_CONFIG_INQUIRY = "/zestecore/system-config/inquiry",
    SYSTEM_CONFIG_UPDATE = "/zestecore/system-config/update",
    SYSTEM_CONFIG_PWA_MANIFEST = "/zestecore/system-config/pwa/manifest",
    APP_CONFIG_MANIFEST = "/zestecore/app-config/manifest",
    APP_CONFIG_PUBLIC = "/zestecore/app-config/public",
    PROMO_CAMPAIGNS_SAVE = "/zestecore/promotions/campaigns/save",
    PROMO_CAMPAIGNS_LIST = "/zestecore/promotions/campaigns/list",
    PROMO_CAMPAIGNS_GET = "/zestecore/promotions/campaigns/get",
    PROMO_CAMPAIGNS_STATUS = "/zestecore/promotions/campaigns/status",
    PROMO_MEDIA_UPLOAD = "/zestecore/promotions/media/upload",
    PROMO_SERVE = "/zestecore/promotions/serve",
    PROMO_EVENTS = "/zestecore/promotions/events",
    PROMO_CAMPAIGNS_DUPLICATE = "/zestecore/promotions/campaigns/duplicate",
    PROMO_PARTNERS_SAVE = "/zestecore/promotions/partners/save",
    PROMO_PARTNERS_LIST = "/zestecore/promotions/partners/list",
    PROMO_PARTNERS_GET = "/zestecore/promotions/partners/get",
    PROMO_SLOTS_LIST = "/zestecore/promotions/slots/list",
    PROMO_SLOTS_SAVE = "/zestecore/promotions/slots/save",
    PROMO_SLOTS_INQUIRY = "/zestecore/promotions/slots/inquiry",
    PROMO_REPORTS_SUMMARY = "/zestecore/promotions/reports/summary",
    PROMO_REPORTS_EXPORT = "/zestecore/promotions/reports/export",
    PROMO_REPORT_SCHEDULE_SAVE = "/zestecore/promotions/reports/schedule/save",
    PROMO_REPORT_SCHEDULE_LIST = "/zestecore/promotions/reports/schedule/list",
    PROMO_REPORT_SCHEDULE_CANCEL = "/zestecore/promotions/reports/schedule/cancel",
    SYSTEM_CONFIG_HISTORY = "/zestecore/system-config/history",
    SYSTEM_CONFIG_ASSET_UPLOAD = "/zestecore/system-config/asset/upload",

    // PACKAGES & SUBSCRIPTIONS
    PACKAGE_SAVE = "/subscriptioncore/packages/save",
    PACKAGE_UPDATE = "/subscriptioncore/packages/update",
    PACKAGE_INQUIRY = "/subscriptioncore/packages/inquiry",
    PACKAGE_DELETE = "/subscriptioncore/packages/delete",
    PACKAGE_ALL = "/subscriptioncore/packages/all",
    PACKAGE_FEATURES_LIST = "/subscriptioncore/packages/features/list",
    PACKAGE_SEARCH = "/subscriptioncore/packages/search",
    PLANS_AVAILABLE = "/subscriptioncore/plans/available",
    SUBSCRIPTION_QUOTE = "/subscriptioncore/subscriptions/quote",
    SUBSCRIPTION_CURRENT = "/subscriptioncore/subscriptions/current",
    SUBSCRIPTION_CREATE = "/subscriptioncore/subscriptions/create",
    SUBSCRIPTION_VERIFY = "/subscriptioncore/subscriptions/payments/verify",
    SUBSCRIPTION_ALL = "/subscriptioncore/subscriptions/all",
    SUBSCRIPTION_ASSIGN = "/subscriptioncore/subscriptions/assign",
    SUBSCRIPTION_INVOICES_LIST = "/subscriptioncore/invoices/list",
    SUBSCRIPTION_INVOICE_DOWNLOAD = "/subscriptioncore/invoices/download",

    // WHATSAPP ADDONS
    WHATSAPP_ADDONS_AVAILABLE = "/subscriptioncore/packages/addons/available",
    WHATSAPP_ADDONS_PURCHASE = "/subscriptioncore/packages/addons/purchase",

    // REPORTS
    ZESTE_REPORTS_GENERATE = "/zestecore/reports/generate",
    ZESTE_FEATURES_GET = "/zestecore/settings/features/get",
    ZESTE_FEATURES_SAVE = "/zestecore/settings/features/save",
    ZESTE_UTILITIES_LIST = "/zestecore/utilities/list",
    ZESTE_UTILITIES_SAVE = "/zestecore/utilities/save",
    ZESTE_UTILITIES_BILLS = "/zestecore/utilities/bills",
    ZESTE_UTILITIES_SEND = "/zestecore/utilities/send",
    ZESTE_UTILITIES_MY = "/zestecore/utilities/my/list",
    ZESTE_UTILITIES_METERS = "/zestecore/utilities/meters/list",
    ZESTE_UTILITIES_METERS_SAVE = "/zestecore/utilities/meters/save",
    ZESTE_UTILITIES_METERS_DELETE = "/zestecore/utilities/meters/delete",
    ZESTE_UTILITIES_METERS_GENERATE = "/zestecore/utilities/meters/generate",
    ZESTE_ENQUIRIES_LIST = "/zestecore/enquiries/list",
    ZESTE_ENQUIRIES_SAVE = "/zestecore/enquiries/save",
    ZESTE_VISITORS_LIST = "/zestecore/visitors/list",
    ZESTE_VISITORS_SAVE = "/zestecore/visitors/save",
    ZESTE_VISITORS_PASS = "/zestecore/visitors/pass",
    ZESTE_HOUSEKEEPING_LIST = "/zestecore/housekeeping/list",
    ZESTE_HOUSEKEEPING_SAVE = "/zestecore/housekeeping/save",
    ZESTE_FEEDBACK_LIST = "/zestecore/feedback/list",
    ZESTE_FEEDBACK_SAVE = "/zestecore/feedback/save",
    ZESTE_STAFF_ATTENDANCE_LIST = "/zestecore/staff-attendance/list",
    ZESTE_STAFF_ATTENDANCE_SAVE = "/zestecore/staff-attendance/save",
    ZESTE_STAFF_ATTENDANCE_PAYROLL = "/zestecore/staff-attendance/payroll",
    ZESTE_STAFF_PAYROLL_DETAIL = "/zestecore/staff-attendance/payroll/detail",
    ZESTE_STAFF_PAYROLL_CONFIG_GET = "/zestecore/staff-attendance/payroll/config/get",
    ZESTE_STAFF_PAYROLL_CONFIG_SAVE = "/zestecore/staff-attendance/payroll/config/save",
    ZESTE_MESS_ATTENDANCE_LIST = "/zestecore/mess-attendance/list",
    ZESTE_MESS_ATTENDANCE_SAVE = "/zestecore/mess-attendance/save",
    ZESTE_AGREEMENTS_LIST = "/zestecore/agreements/list",
    ZESTE_AGREEMENTS_SAVE = "/zestecore/agreements/save",
    ZESTE_AGREEMENTS_BULK = "/zestecore/agreements/bulk",
    ZESTE_AGREEMENTS_SEND = "/zestecore/agreements/send",
    ZESTE_AGREEMENTS_RESEND = "/zestecore/agreements/resend",
    ZESTE_AGREEMENTS_SUMMARY = "/zestecore/agreements/summary",
    ZESTE_AGREEMENTS_SIGNATURE = "/zestecore/agreements/signature",
    ZESTE_TENANT_PHOTO_GET = "/zestecore/tenants/my/photo/get",
    ZESTE_TENANT_PHOTO_SAVE = "/zestecore/tenants/my/photo/save",
    ZESTE_GST_INVOICES_LIST = "/zestecore/gst-invoices/list",
    ZESTE_GST_INVOICES_GENERATE = "/zestecore/gst-invoices/generate",
    ZESTE_GST_INVOICES_GENERATE_BULK = "/zestecore/gst-invoices/generate-bulk",
    ZESTE_GST_INVOICES_CANDIDATES = "/zestecore/gst-invoices/candidates",
    ZESTE_GST_INVOICES_CANCEL = "/zestecore/gst-invoices/cancel",
    ZESTE_GST_SETTINGS_GET = "/zestecore/gst-invoices/settings/get",
    ZESTE_GST_SETTINGS_SAVE = "/zestecore/gst-invoices/settings/save",
    ZESTE_REMINDERS_SETUPS = "/zestecore/reminders/setups/list",
    ZESTE_REMINDERS_SETUPS_SAVE = "/zestecore/reminders/setups/save",
    ZESTE_REMINDERS_SETUPS_DELETE = "/zestecore/reminders/setups/delete",
    ZESTE_REMINDERS_AUDIENCE = "/zestecore/reminders/audience",
    ZESTE_REMINDERS_SENDS = "/zestecore/reminders/sends/list",
    ZESTE_REMINDERS_SENDS_CANCEL = "/zestecore/reminders/sends/cancel",
    ZESTE_REMINDERS_SENDS_RESEND = "/zestecore/reminders/sends/resend",
    ZESTE_ROOM_RULES_LIST = "/zestecore/room-rules/list",
    ZESTE_ROOM_RULES_SAVE = "/zestecore/room-rules/save",
    ZESTE_STAYS_TRANSFER = "/zestecore/stays/transfer",
    ZESTE_STAYS_TRANSFER_LIST = "/zestecore/stays/transfer/list",
    ZESTE_INSIGHTS_SUMMARY = "/zestecore/insights/summary",
    ZESTE_ROOM_CHANGES_MY_OPTIONS = "/zestecore/room-changes/my/options",
    ZESTE_ROOM_CHANGES_MY_REQUEST = "/zestecore/room-changes/my/request",
    ZESTE_ROOM_CHANGES_MY_LIST = "/zestecore/room-changes/my/list",
    ZESTE_ROOM_CHANGES_MY_CANCEL = "/zestecore/room-changes/my/cancel",
    ZESTE_ROOM_CHANGES_LIST = "/zestecore/room-changes/list",
    ZESTE_ROOM_CHANGES_APPROVE = "/zestecore/room-changes/approve",
    ZESTE_ROOM_CHANGES_REJECT = "/zestecore/room-changes/reject",
    ZESTE_VISITORS_MY_LIST = "/zestecore/visitors/my/list",
    ZESTE_VISITORS_MY_SAVE = "/zestecore/visitors/my/save",
    ZESTE_MESS_ATTENDANCE_MY_LIST = "/zestecore/mess-attendance/my/list",
    ZESTE_MESS_ATTENDANCE_MY_SAVE = "/zestecore/mess-attendance/my/save",
    ZESTE_FEEDBACK_MY_LIST = "/zestecore/feedback/my/list",
    ZESTE_FEEDBACK_MY_SAVE = "/zestecore/feedback/my/save",
    ZESTE_AGREEMENTS_MY_LIST = "/zestecore/agreements/my/list",
    ZESTE_AGREEMENTS_MY_ACCEPT = "/zestecore/agreements/my/accept",
    ZESTE_REMINDERS_SEND = "/zestecore/reminders/send",
    ZESTE_CHECKOUT_SETTLEMENT = "/zestecore/stays/checkout/settlement",
    ZESTE_RENT_REVISION_LIST = "/zestecore/tenants/rent-revision/list",
    ZESTE_RENT_REVISION_SAVE = "/zestecore/tenants/rent-revision/save",
    ZESTE_LATE_FEE_GET = "/zestecore/billing/late-fee/get",
    ZESTE_LATE_FEE_SAVE = "/zestecore/billing/late-fee/save",
    ZESTE_REPORTS_GET_ALL = "/zestecore/reports/all",
    ZESTE_REPORTS_CHART = "/zestecore/reports/chart",
    ZESTE_REPORTS_CATALOG = "/zestecore/reports/catalog",
    ZESTE_REPORTS_TEMPLATES = "/zestecore/reports/templates",
    ZESTE_REPORTS_SAVED_SAVE = "/zestecore/reports/saved/save",
    ZESTE_REPORTS_SAVED_LIST = "/zestecore/reports/saved/list",
    ZESTE_REPORTS_SAVED_DELETE = "/zestecore/reports/saved/delete",
    ZESTE_REPORTS_SCHEDULE_SAVE = "/zestecore/reports/schedule/save",
    ZESTE_REPORTS_SCHEDULE_LIST = "/zestecore/reports/schedule/list",
    ZESTE_REPORTS_SCHEDULE_DELETE = "/zestecore/reports/schedule/delete",
    ZESTE_REPORTS_SCHEDULE_RUN_NOW = "/zestecore/reports/schedule/run-now",
    INV_REPORTS_GENERATE = "/api/v1/inv/reports/generate",
    INV_REPORTS_GET_ALL = "/api/v1/inv/reports/all",
    INV_REPORTS_CHART = "/api/v1/inv/reports/chart",
    INV_REPORTS_CATALOG = "/api/v1/inv/reports/catalog",
    INV_REPORTS_TEMPLATES = "/api/v1/inv/reports/templates",

    // FINANCIAL TRANSACTIONS
    FINANCIAL_TX_CREATE = "/zestecore/financial-transactions/create",
    FINANCIAL_TX_UPDATE = "/zestecore/financial-transactions/update",
    FINANCIAL_TX_CANCEL = "/zestecore/financial-transactions/cancel",
    FINANCIAL_TX_GET_ALL = "/zestecore/financial-transactions/all",
    FINANCIAL_TX_SEARCH = "/zestecore/financial-transactions/search",
    FINANCIAL_TX_INQUIRY = "/zestecore/financial-transactions/inquiry",
    FINANCIAL_TX_DASHBOARD = "/zestecore/financial-transactions/dashboard",
    FINANCIAL_TX_MONTHLY_SUMMARY = "/zestecore/financial-transactions/monthly-summary",
    FINANCIAL_TX_CATEGORY_SUMMARY = "/zestecore/financial-transactions/category-summary",

    // ─── v2 additions (Zeste v2 UI integration guide) ──────────────────────────

    // UAM - privileges (CEO maintains the permission catalogue)
    UAM_PRIVILEGES_CREATE = "/uam/privileges/create",
    UAM_PRIVILEGES_UPDATE = "/uam/privileges/update",

    // PROPERTY - single-record reads and bed count
    AMENITY_INQUIRY = "/zestecore/amenities/inquiry",
    AMENITY_GET = "/zestecore/amenities/get",
    BED_INQUIRY = "/zestecore/beds/inquiry",
    BED_COUNT = "/zestecore/beds/count",
    FLOOR_INQUIRY = "/zestecore/floors/inquiry",
    ROOM_INQUIRY = "/zestecore/rooms/inquiry",
    ROOM_TYPE_INQUIRY = "/zestecore/room-types/inquiry",

    // DASHBOARD - revenue targets
    DASHBOARD_TARGETS_SET = "/zestecore/dashboard/targets/set",
    DASHBOARD_TARGETS_LIST = "/zestecore/dashboard/targets/list",

    // SEARCH & AUDIT (Phase 6; return 400 until search is enabled on the server)
    SEARCH_GLOBAL = "/zestecore/search/global",
    AUDIT_ALL = "/zestecore/audit/all",
    AUDIT_SUMMARY = "/zestecore/audit/summary",
    AUDIT_BY_ID = "/zestecore/audit/by-id",
    AUDIT_DOWNLOAD = "/zestecore/audit/download",
    SEARCH_REINDEX = "/zestecore/search/reindex",

    // BILLING - deposits and refunds
    DEPOSIT_CREATE = "/zestecore/deposits/create",
    DEPOSIT_SETTLE = "/zestecore/deposits/settle",
    PAYMENT_REFUND = "/zestecore/payments/refund",

    // COMMUNICATION - templates, delivery log, outbound webhooks (plain JSON bodies)
    COMM_TEMPLATE_BY_CODE = "/communication/templates/by-code",
    COMM_DELIVERIES_SEARCH = "/communication/deliveries/search",
    COMM_WEBHOOK_CREATE = "/communication/webhooks/create",
    COMM_WEBHOOK_UPDATE = "/communication/webhooks/update",
    COMM_WEBHOOK_LIST = "/communication/webhooks/list",
    COMM_WEBHOOK_DELETE = "/communication/webhooks/delete",
    COMM_WEBHOOK_ROTATE_SECRET = "/communication/webhooks/rotate-secret",
    COMM_WEBHOOK_DELIVERIES = "/communication/webhooks/deliveries",
    COMM_WEBHOOK_REDELIVER = "/communication/webhooks/redeliver",
    COMM_WEBHOOK_TEST = "/communication/webhooks/test",
    COMM_WEBHOOK_EVENT_TYPES = "/communication/webhooks/event-types",

    // SUBSCRIPTIONS - owner usage and platform administration
    SUBSCRIPTION_USAGE = "/subscriptioncore/subscriptions/usage",
    SUBSCRIPTION_LIST = "/subscriptioncore/subscriptions/list",
    SUBSCRIPTION_EXTEND = "/subscriptioncore/subscriptions/extend",
    SUBSCRIPTION_CANCEL = "/subscriptioncore/subscriptions/cancel",
    SUBSCRIPTION_REVENUE_SUMMARY = "/subscriptioncore/revenue/summary",
    SUBSCRIPTION_REVENUE_TRANSACTIONS = "/subscriptioncore/revenue/transactions",

    // INVENTORY - dashboard widgets
    INV_DASHBOARD_STOCK_MOVEMENTS = "/api/v1/inv/dashboard/stock-movements",
    INV_DASHBOARD_WAREHOUSE_CAPACITY = "/api/v1/inv/dashboard/warehouse-capacity",
    INV_DASHBOARD_ACTIVE_ALERTS = "/api/v1/inv/dashboard/active-alerts",

    // INVENTORY - batches, nearest stock, QR labels, item-type seeding, vendor mapping reads
    INV_BATCH_GET_ALL = "/api/v1/inv/inventory-batch/get-all",
    INV_BATCH_INQUIRY = "/api/v1/inv/inventory-batch/inquiry",
    INV_BATCH_SEARCH = "/api/v1/inv/inventory-batch/search",
    INV_STOCK_NEAREST = "/api/v1/inv/stock/nearest-inventory-stock",
    INV_QR_GENERATE = "/api/v1/inv/qr/generate",
    INV_QR_DOWNLOAD = "/api/v1/inv/qr/download",
    INV_QR_UPLOAD = "/api/v1/inv/qr/upload",
    INV_ITEM_TYPE_SEED_DEFAULTS = "/api/v1/inv/item-type/seed-defaults",
    INV_VENDOR_MAPPING_GET_ALL = "/api/v1/inv/vendor-mapping/get-all",
    INV_VENDOR_MAPPING_INQUIRY = "/api/v1/inv/vendor-mapping/inquiry",

    // INVENTORY - room asset register
    INV_ASSET_CREATE = "/api/v1/inv/assets/create",
    INV_ASSET_UPDATE = "/api/v1/inv/assets/update",
    INV_ASSET_ASSIGN = "/api/v1/inv/assets/assign",
    INV_ASSET_MAINTENANCE = "/api/v1/inv/assets/maintenance",
    INV_ASSET_DISPOSE = "/api/v1/inv/assets/dispose",
    INV_ASSET_INQUIRY = "/api/v1/inv/assets/inquiry",
    INV_ASSET_GET_ALL = "/api/v1/inv/assets/get-all",
    INV_ASSET_SEARCH = "/api/v1/inv/assets/search",
    INV_ASSET_DOWNLOAD = "/api/v1/inv/assets/download",
}