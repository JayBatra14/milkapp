export const en = {
  // General
  app_name: 'Dairy Ledger',
  shop_name: 'Shree Dairy',
  demo_badge: 'Demo mode: mock data',
  loading: 'Loading...',
  error: 'Something went wrong',
  retry: 'Retry',
  save: 'Save',
  cancel: 'Cancel',
  delete: 'Delete',
  edit: 'Edit',
  add: 'Add',
  confirm: 'Confirm',
  back: 'Back',
  done: 'Done',
  search: 'Search...',
  filter: 'Filter',
  empty_state: 'Nothing here yet',
  pull_to_refresh: 'Pull to refresh',

  // Auth
  login_title: 'Welcome to Dairy Ledger',
  login_owner: 'Continue as Owner',
  login_agent: 'Continue as Delivery Agent',
  select_agent: 'Select Agent',

  // Shifts
  shift_morning: 'Morning',
  shift_evening: 'Evening',

  // Delivery status
  status_pending: 'Pending',
  status_delivered: 'Delivered',
  status_not_delivered: 'Not Delivered',

  // Not delivered reasons
  reason_customer_not_home: 'Customer not home',
  reason_customer_on_holiday: 'Customer on holiday',
  reason_refused: 'Refused delivery',
  reason_other: 'Other',

  // Agent screens
  tab_today: 'Today',
  tab_calendar: 'Calendar',
  tab_leave: 'Leave',
  today_title: "Today's Deliveries",
  morning_shift: 'Morning Shift',
  evening_shift: 'Evening Shift',
  mark_delivered: 'Mark Delivered',
  mark_not_delivered: 'Not Delivered',
  undo_delivery: 'Undo Delivery',
  cash_collected: 'Cash Collected (Rs)',
  call_customer: 'Call',
  open_maps: 'Maps',
  progress: '{{delivered}} of {{total}} delivered',
  search_deliveries: 'Search by name or mobile number',
  all_shifts: 'All shifts',
  no_matching_deliveries: 'No matching deliveries',
  delivery_products: 'Products ({{count}})',
  delivery_product_totals: 'Product breakdown for today',
  no_delivery_products: 'No quantities to show for today.',
  order_amount: 'Order amount',
  delivered_bill_total: 'Delivered bill total',
  add_extra_products: 'Add Products',
  add_pending_order: 'Create pending order',
  no_orderable_products: 'No available products have a price for today.',
  invalid_order_quantity: 'Enter a positive quantity with up to three decimal places for each product you want to add.',
  add_vacation: 'Add Vacation',
  on_vacation: 'On vacation today',
  vacation_start: 'Start date',
  vacation_end: 'End date',
  vacation_saved: 'Vacation saved',

  // Order detail
  order_detail: 'Order Detail',
  items: 'Items',
  change_qty: 'Change Quantity',
  reason_for_non_delivery: 'Reason for non-delivery',
  note: 'Note (optional)',

  // Calendar
  calendar_title: 'Delivery Calendar',
  tap_day: 'Tap a day for details',

  // Leave
  leave_title: 'Leave Requests',
  request_leave: 'Request Leave',
  from_date: 'From Date (YYYY-MM-DD)',
  to_date: 'To Date (YYYY-MM-DD)',
  reason: 'Reason',
  leave_status_pending: 'Pending',
  leave_status_approved: 'Approved',
  leave_status_rejected: 'Rejected',

  // Dashboard
  dashboard_title: 'Dashboard',
  total_deliveries: 'Total',
  delivered: 'Delivered',
  pending: 'Pending',
  not_delivered: 'Not Delivered',
  cash_today: 'Cash Today',
  total_outstanding: 'Total Outstanding',
  agents_on_leave: 'Agents on Leave',
  customers_on_holiday: 'Customers on Holiday',

  // Agents
  agents_title: 'Agents',
  add_agent: 'Add Agent',
  agent_name: 'Name',
  agent_phone: 'Phone',
  agent_area: 'Area',
  deactivate_agent: 'Deactivate',
  deactivate_confirm: 'Are you sure you want to deactivate this agent?',

  // Customers
  customers_title: 'Customers',
  add_customer: 'Add Customer',
  customer_name: 'Name',
  customer_phone: 'Phone',
  customer_address: 'Address',
  customer_landmark: 'Landmark',
  customer_agent: 'Assigned Agent',
  customer_status: 'Status',
  customer_active: 'Active',
  customer_stopped: 'Stopped',
  stop_customer: 'Stop Deliveries',
  restart_customer: 'Resume Deliveries',
  stop_confirm: 'Stop deliveries for this customer?',
  opening_balance: 'Opening Balance (Rs)',
  current_balance: 'Current Balance',

  // Products
  products_title: 'Products',
  add_product: 'Add Product',
  product_name_en: 'Name (English)',
  product_name_hi: 'Name (Hindi)',
  product_unit: 'Unit',
  product_price: 'Price (Rs per unit)',
  product_available: 'Available',
  price_history: 'Price History',

  // Billing
  billing_title: 'Billing',
  generate_bill: 'Generate Bill',
  generate_all_bills: 'Generate All Bills',
  bill_period: 'Period',
  bill_subtotal: 'Subtotal',
  bill_opening: 'Previous Balance',
  bill_payments: 'Payments Received',
  bill_total: 'Total Due',
  share_bill: 'Share Bill',
  whatsapp_share: 'Share on WhatsApp',
  pdf_generating: 'Generating PDF...',

  // Payments
  payments_title: 'Payments',
  add_payment: 'Record Payment',
  payment_amount: 'Amount (Rs)',
  payment_mode: 'Payment Mode',
  payment_cash: 'Cash',
  payment_upi: 'UPI',
  payment_bank: 'Bank Transfer',
  payment_cheque: 'Cheque',
  payment_date: 'Date (YYYY-MM-DD)',
  payment_note: 'Note (optional)',

  // Reports
  reports_title: 'Reports',
  report_daily: 'Daily Summary',
  report_monthly: 'Monthly Summary',
  report_outstanding: 'Outstanding Dues',
  report_agent: 'Agent Breakdown',
  report_product: 'Product Breakdown',
  export_csv: 'Export CSV',

  // Notifications
  notifications_title: 'Notifications',
  mark_all_read: 'Mark All Read',

  // Settings
  settings_title: 'Settings',
  shop_settings: 'Shop Settings',
  demo_tools: 'Demo Tools',
  switch_role: 'Switch Role / User',
  reset_data: 'Reset Demo Data',
  reset_confirm: 'This will reset ALL demo data to initial state. Continue?',
  fast_forward: 'Generate orders for chosen date',
  language_setting: 'Language',
  agents_can_change_qty: 'Agents can change quantity',
  cutoff_time: 'Delivery cut-off time',

  // Leaves (owner)
  leaves_title: 'Leaves & Holidays',
  approve_leave: 'Approve',
  reject_leave: 'Reject',
  substitute_agent: 'Substitute Agent',

  // Standing orders
  standing_orders: 'Standing Orders',
  add_standing_order: 'Add Standing Order',
  quantity: 'Quantity',
  shift: 'Shift',
  weekdays: 'Weekdays',
  everyday: 'Every day',

  // Units
  unit_litre: 'Litre',
  unit_kg: 'Kg',
  unit_packet: 'Packet',
  unit_piece: 'Piece',

  // Days
  day_sun: 'Sun',
  day_mon: 'Mon',
  day_tue: 'Tue',
  day_wed: 'Wed',
  day_thu: 'Thu',
  day_fri: 'Fri',
  day_sat: 'Sat',
};

export type TranslationKeys = keyof typeof en;
