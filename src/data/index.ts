import * as hosted from './supabase/repositories';
import { subscribeHostedChanges } from './supabase/changes';
import { mockAuthRepo } from './mock/MockAuthRepo';
import { mockAgentRepo } from './mock/MockAgentRepo';
import { mockAgentPayoutRepo } from './mock/MockAgentPayoutRepo';
import { mockCustomerRepo } from './mock/MockCustomerRepo';
import { mockDeliveryPlanningRepo } from './mock/MockDeliveryPlanningRepo';
import { mockCustomerRateRepo } from './mock/MockCustomerRateRepo';
import { mockBottleRepo } from './mock/MockBottleRepo';
import { mockProductRepo } from './mock/MockProductRepo';
import { mockStandingOrderRepo } from './mock/MockStandingOrderRepo';
import { mockOrderRepo } from './mock/MockOrderRepo';
import { mockHolidayRepo } from './mock/MockHolidayRepo';
import { mockLeaveRepo } from './mock/MockLeaveRepo';
import { mockBillRepo } from './mock/MockBillRepo';
import { mockPaymentRepo } from './mock/MockPaymentRepo';
import { mockNotificationRepo } from './mock/MockNotificationRepo';
import { mockSettingsRepo } from './mock/MockSettingsRepo';
import { mockMonthlyEntryRepo } from './mock/MockMonthlyEntryRepo';
import { mockSupplierRepo } from './mock/MockSupplierRepo';

export const IS_MOCK = process.env.EXPO_PUBLIC_DATA_BACKEND !== 'supabase';

export const authRepo = IS_MOCK ? mockAuthRepo : hosted.auth;
export const agentRepo = IS_MOCK ? mockAgentRepo : hosted.agents;
export const agentProfileEditingEnabled = IS_MOCK;
export const agentPayoutRepo = IS_MOCK ? mockAgentPayoutRepo : null;
export const customerRepo = IS_MOCK ? mockCustomerRepo : hosted.customers;
export const agentCustomerRepo = IS_MOCK ? mockCustomerRepo : null;
export const customerLocationsEnabled = IS_MOCK;
export const deliveryPlanningRepo = IS_MOCK ? mockDeliveryPlanningRepo : null;
export const customerRateRepo = IS_MOCK ? mockCustomerRateRepo : null;
export const bottleRepo = IS_MOCK ? mockBottleRepo : null;
export const productRepo = IS_MOCK ? mockProductRepo : hosted.products;
export const standingOrderRepo = IS_MOCK ? mockStandingOrderRepo : hosted.standingOrders;
export const orderRepo = IS_MOCK ? mockOrderRepo : hosted.orders;
export const holidayRepo = IS_MOCK ? mockHolidayRepo : hosted.holidays;
export const leaveRepo = IS_MOCK ? mockLeaveRepo : hosted.leaves;
export const billRepo = IS_MOCK ? mockBillRepo : hosted.bills;
export const paymentRepo = IS_MOCK ? mockPaymentRepo : hosted.payments;
export const notificationRepo = IS_MOCK ? mockNotificationRepo : hosted.notifications;
export const settingsRepo = IS_MOCK ? mockSettingsRepo : hosted.settings;
export const monthlyEntryRepo = IS_MOCK ? mockMonthlyEntryRepo : null;
export const supplierRepo = IS_MOCK ? mockSupplierRepo : null;

import { emitter, delay, fastForwardToDate, resetStore } from './mock/store';
import type { DemoRepo, StoreEvent } from './repositories';

export const demoRepo: DemoRepo = IS_MOCK ? {
  async reset() {
    await delay();
    await resetStore();
  },
  async generateOrders(date) {
    await delay();
    return fastForwardToDate(date);
  },
} : hosted.tools;

export function subscribeToChanges(events: StoreEvent | StoreEvent[], listener: () => void) {
  const names = [events].flat();
  if (!IS_MOCK) return subscribeHostedChanges(names, listener);
  for (const name of names) emitter.on(name, listener);
  return () => {
    for (const name of names) emitter.off(name, listener);
  };
}
