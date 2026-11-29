import AsyncStorage from '@react-native-async-storage/async-storage';
import EventEmitter from 'eventemitter3';
import { buildSeedData, SeedData } from './seed';
import {
  Agent, Bill, Customer, CustomerHoliday, AgentLeave, Order,
  Payment, Product, ProductPrice, AppNotification,
  ShopSettings, StandingOrderLine, User, DateString,
} from '../../domain/types';
import { generateDailyOrders } from '../../domain/orderGeneration';

const STORAGE_KEY = 'dairy_ledger_mock_store_v1';
const MOCK_DELAY_MS = 300;

export const emitter = new EventEmitter();

export type StoreEvent =
  | 'orders:changed'
  | 'customers:changed'
  | 'agents:changed'
  | 'leaves:changed'
  | 'holidays:changed'
  | 'bills:changed'
  | 'payments:changed'
  | 'notifications:changed'
  | 'settings:changed'
  | 'products:changed';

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
  };
}

async function persist() {
  if (!_state) return;
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(_state));
  } catch (e) {
    console.warn('[MockStore] persist failed:', e);
  }
}

async function hydrate() {
  if (_hydrated) return;
  if (_hydratingPromise) return _hydratingPromise;

  _hydratingPromise = (async () => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as StoreState;
        if (parsed.seeded) {
          _state = parsed;
          _hydrated = true;
          return;
        }
      }
    } catch (e) {
      console.warn('[MockStore] hydrate failed, falling back to seed:', e);
    }
    _state = defaultState();
    _hydrated = true;
    await persist();
  })();

  return _hydratingPromise;
}

export async function resetStore(): Promise<void> {
  _state = defaultState();
  _hydrated = true;
  await persist();
  const allEvents: StoreEvent[] = [
    'orders:changed', 'customers:changed', 'agents:changed',
    'leaves:changed', 'holidays:changed', 'bills:changed',
    'payments:changed', 'notifications:changed', 'settings:changed',
    'products:changed',
  ];
  allEvents.forEach((ev) => emitter.emit(ev));
}

/** Fast-forward helper: generates orders for any chosen date if not already generated */
export async function fastForwardToDate(targetDate: DateString): Promise<number> {
  await hydrate();
  const s = _state!;
  const existingForDate = s.orders.filter((o) => o.date === targetDate);
  if (existingForDate.length > 0) {
    return existingForDate.length;
  }

  const activeCustomers = s.customers.filter((c) => c.status === 'active');
  const inputs = generateDailyOrders({
    date: targetDate,
    customers: activeCustomers,
    standingOrders: s.standingOrders,
    leaves: s.leaves,
    holidays: s.holidays,
    productPrices: s.productPrices,
  });

  const now = new Date().toISOString();
  const newOrders: Order[] = inputs.map((inp, idx) => ({
    id: `ord-ff-${targetDate}-${idx + 1}-${Date.now()}`,
    customerId: inp.customerId,
    agentId: inp.agentId,
    date: inp.date,
    shift: inp.shift,
    status: 'pending',
    items: inp.items,
    createdAt: now,
    updatedAt: now,
  }));

  _state = {
    ...s,
    orders: [...s.orders, ...newOrders],
  };
  await persist();
  emitter.emit('orders:changed');
  return newOrders.length;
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
  event?: StoreEvent,
): Promise<void> {
  await hydrate();
  _state = updater(_state!);
  await persist();
  if (event) emitter.emit(event);
}

export function genId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
}
