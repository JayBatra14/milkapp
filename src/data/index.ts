/**
 * src/data/index.ts
 *
 * Single export point for all active repositories.
 * To swap from mock data to Supabase (or any real database):
 * 1. Implement the repository interfaces in src/data/supabase/
 * 2. Update the export statements in this file to export from ./supabase/
 *
 * No screens, hooks, or domain logic will ever need to change!
 */
export { mockAuthRepo as authRepo } from './mock/MockAuthRepo';
export { mockAgentRepo as agentRepo } from './mock/MockAgentRepo';
export { mockCustomerRepo as customerRepo } from './mock/MockCustomerRepo';
export { mockProductRepo as productRepo } from './mock/MockProductRepo';
export { mockStandingOrderRepo as standingOrderRepo } from './mock/MockStandingOrderRepo';
export { mockOrderRepo as orderRepo } from './mock/MockOrderRepo';
export { mockHolidayRepo as holidayRepo } from './mock/MockHolidayRepo';
export { mockLeaveRepo as leaveRepo } from './mock/MockLeaveRepo';
export { mockBillRepo as billRepo } from './mock/MockBillRepo';
export { mockPaymentRepo as paymentRepo } from './mock/MockPaymentRepo';
export { mockNotificationRepo as notificationRepo } from './mock/MockNotificationRepo';
export { mockSettingsRepo as settingsRepo } from './mock/MockSettingsRepo';

export const IS_MOCK = true;
