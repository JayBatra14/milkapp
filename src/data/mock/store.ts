import AsyncStorage from '@react-native-async-storage/async-storage';
import EventEmitter from 'eventemitter3';
import { buildSeedData } from './seed';
import type { StoreEvent } from '../repositories';
import {
  Agent, Bill, Customer, CustomerHoliday, AgentLeave, Order,
  Payment, Product, ProductPrice, AppNotification,
  ShopSettings, StandingOrderLine, User, DateString,
} from '../../domain/types';
import { generateDailyOrders } from '../../domain/orderGeneration';
import { today } from '../../domain/dates';
import { refreshBills } from './billingState';

const STORAGE_KEY = 'dairy_ledger_mock_store_v1';
const MOCK_DELAY_MS = 300;

export const emitter = new EventEmitter();

export interface StoreState {
  settings: ShopSettings;
  users: User[];
  agents: Agent[];
  products: Product[];
  productPrices: ProductPrice[];
  customers: Customer[];
  standingOrders: StandingOrderLine[];
  holidays: CustomerHoliday[];
  leaves: AgentLeave[];
  orders: Order[];
  payments: Payment[];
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
    'orders:changed', 'customers:changed', 'agents:changed',
    'leaves:changed', 'holidays:changed', 'bills:changed',
    'payments:changed', 'notifications:changed', 'settings:changed',
    'products:changed',
  ];
  await setState(() => defaultState(), allEvents);
}

/** Fast-forward helper: generates orders for any chosen date if not already generated */
export async function fastForwardToDate(targetDate: DateString): Promise<number> {
  let count = 0;
  await setState((state) => {
    count = state.orders.filter((order) => order.date === targetDate).length;
    if (count > 0 || state.generatedDates?.includes(targetDate)) return state;

    const inputs = generateDailyOrders({
      date: targetDate,
      customers: state.customers,
      standingOrders: state.standingOrders.filter((line) =>
        state.products.some((product) => product.id === line.productId && product.isAvailable)),
      leaves: state.leaves,
      holidays: state.holidays,
      productPrices: state.productPrices,
    });
    const now = new Date().toISOString();
    const newOrders: Order[] = inputs.map((input) => ({
      ...input,
      id: genId('ord'),
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    }));
    count = newOrders.length;
    return {
      ...state,
      generatedDates: [...(state.generatedDates ?? []), targetDate],
      orders: [...state.orders, ...newOrders],
    };
  }, 'orders:changed');
  return count;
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
