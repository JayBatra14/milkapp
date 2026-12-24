import AsyncStorage from '@react-native-async-storage/async-storage';
import EventEmitter from 'eventemitter3';
import { buildSeedData } from './seed';
import type { StoreEvent } from '../repositories';
import {
  Agent, AgentPayout, Bill, Customer, CustomerHoliday, AgentLeave, Order,
  Payment, Product, ProductPrice, AppNotification,
  ShopSettings, StandingOrderLine, User, DateString, CustomerRate, DeliverySkip,
} from '../../domain/types';
import { generateDailyOrders } from '../../domain/orderGeneration';
import { today } from '../../domain/dates';
import { refreshBills } from './billingState';
import { entrySlotKey } from '../../domain/monthlyEntries';
import { isDeliverySkipped } from '../../domain/deliveryPlanning';
import type { Supplier, SupplierTransaction } from '../../domain/suppliers';
import type { AgentBottleHandoff } from '../../domain/bottles';

const STORAGE_KEY = 'dairy_ledger_mock_store_v1';
const MOCK_DELAY_MS = 300;

export const emitter = new EventEmitter();

export interface StoreState {
  suppliers?: Supplier[];
  supplierTransactions?: SupplierTransaction[];
  settings: ShopSettings;
  users: User[];
  agents: Agent[];
  products: Product[];
  productPrices: ProductPrice[];
  customerRates?: CustomerRate[];
  customers: Customer[];
  nextUnnamedCustomerNumber?: number;
  routeSequences?: Record<string, string[]>;
  deliverySkips?: Record<string, DeliverySkip>;
  returnedBottles?: Record<string, number>;
  agentBottleHandoffs?: AgentBottleHandoff[];
  standingOrders: StandingOrderLine[];
  holidays: CustomerHoliday[];
  leaves: AgentLeave[];
  orders: Order[];
  suppressedOrderSlots?: Record<string, true>;
  payments: Payment[];
  agentPayouts?: AgentPayout[];
  bills: Bill[];
  notifications: AppNotification[];
  currentUserId: string | null;
  seeded: boolean;
  generatedDates?: DateString[];
  deliveryCashIncludedInBills?: boolean;
}

let _state: StoreState | null = null;
let _hydrated = false;
let _hydratingPromise: Promise<void> | null = null;

function defaultState(): StoreState {
  const seed = buildSeedData();
  return {
    ...seed,
    currentUserId: null,
    seeded: true,
    deliveryCashIncludedInBills: true,
    generatedDates: [...new Set([...seed.orders.map((order) => order.date), today()])],
  };
}

function persist(state: StoreState) {
  return AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

let pendingWrite: Promise<void> = Promise.resolve();

async function hydrate() {
  if (_hydrated) return;
  if (_hydratingPromise) return _hydratingPromise;

  _hydratingPromise = (async () => {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    let saved: StoreState | undefined;
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as StoreState | null;
        if (parsed?.seeded) saved = parsed;
      } catch (error) {
        console.warn('[MockStore] Invalid saved data, using demo seed:', error);
      }
    }

    let state = saved ?? defaultState();
    if (saved && !saved.deliveryCashIncludedInBills) {
      const firstCashDateByCustomer = new Map<string, DateString>();
      for (const order of saved.orders) {
        if (order.status !== 'delivered' || (order.cashCollectedPaise ?? 0) <= 0) continue;
        const first = firstCashDateByCustomer.get(order.customerId);
        if (!first || order.date < first) firstCashDateByCustomer.set(order.customerId, order.date);
      }
      const now = new Date().toISOString();
      for (const [customerId, firstCashDate] of firstCashDateByCustomer) {
        state = refreshBills(state, customerId, firstCashDate, now);
      }
      state = { ...state, deliveryCashIncludedInBills: true };
    }

    if (state !== saved) await persist(state);
    _state = state;
    _hydrated = true;
  })().finally(() => {
    _hydratingPromise = null;
  });

  return _hydratingPromise;
}

export async function resetStore(): Promise<void> {
  const allEvents: StoreEvent[] = [
    'orders:changed', 'customers:changed', 'bottles:changed', 'agent-bottles:changed', 'agents:changed',
    'leaves:changed', 'holidays:changed', 'bills:changed',
    'payments:changed', 'notifications:changed', 'settings:changed',
    'products:changed', 'agent-payouts:changed', 'customer-rates:changed', 'delivery-planning:changed', 'suppliers:changed',
  ];
  await setState(() => defaultState(), allEvents);
}

/** Refreshes pending recurring orders for the selected date. */
export async function fastForwardToDate(targetDate: DateString): Promise<number> {
  let changed = 0;
  await setState((state) => {
    const result = reconcileOrdersForDate(state, targetDate);
    changed = result.changed;
    return changed ? { ...state, orders: result.orders } : state;
  }, 'orders:changed');
  return changed;
}

export function reconcileOrdersForDate(state: StoreState, targetDate: DateString) {
  let changed = 0;
  const activeAgents = new Set(state.agents.filter((agent) => agent.isActive && !agent.isArchived).map((agent) => agent.id));
  const slot = (order: Pick<Order, 'customerId' | 'shift'>) => `${order.customerId}|${order.shift}`;
  const isRecurring = (order: Order) => order.date === targetDate &&
    (order.generated ?? /^ord-\d+$/.test(order.id));
  const desired = new Map(generateDailyOrders({
    date: targetDate,
    customers: state.customers,
    standingOrders: state.standingOrders.filter((line) =>
      state.products.some((product) => product.id === line.productId && product.isAvailable && !product.isArchived)),
    leaves: state.leaves,
    holidays: state.holidays,
    productPrices: state.productPrices,
    customerRates: state.customerRates,
  }).filter((order) => activeAgents.has(order.agentId) &&
    !isDeliverySkipped(state.deliverySkips, order.customerId, targetDate) &&
    !state.suppressedOrderSlots?.[entrySlotKey(order.customerId, targetDate, order.shift)])
    .map((order) => [slot(order), order]));

  const now = new Date().toISOString();
  const mayRefresh = targetDate >= today();
  const orders = state.orders.flatMap((order) => {
    if (!isRecurring(order)) return [order];
    if (isDeliverySkipped(state.deliverySkips, order.customerId, order.date)) return [order];
    const next = desired.get(slot(order));
    desired.delete(slot(order));
    if (!mayRefresh || order.status !== 'pending' || order.scheduleLocked) return [order];
    if (!next) {
      changed++;
      return [];
    }

    const items = next.items.map((item) => ({
      ...item,
      unitPricePaise: order.items.find((previous) => previous.productId === item.productId)?.unitPricePaise ?? item.unitPricePaise,
    }));
    if (order.agentId === next.agentId && JSON.stringify(items) === JSON.stringify(order.items)) return [order];
    changed++;
    return [{ ...order, ...next, items, updatedAt: now }];
  });
  for (const next of desired.values()) {
    orders.push({ ...next, id: genId('ord'), status: 'pending', generated: true, createdAt: now, updatedAt: now });
    changed++;
  }
  return { orders, changed };
}

export function delay(ms = MOCK_DELAY_MS): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function getState(): Promise<StoreState> {
  await hydrate();
  return _state!;
}

export async function setState(
  updater: (s: StoreState) => StoreState,
  events: StoreEvent | StoreEvent[] = [],
): Promise<void> {
  const write = pendingWrite.then(async () => {
    await hydrate();
    const next = updater(_state!);
    if (next === _state) return;
    await persist(next);
    _state = next;
    for (const event of [events].flat()) emitter.emit(event);
  });
  pendingWrite = write.catch(() => {});
  return write;
}

export function genId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
}
