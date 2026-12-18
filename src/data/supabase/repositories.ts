import { today } from '../../domain/dates';
import type { Bill, Payment, ProductPrice, User, DateString } from '../../domain/types';
import type {
  AgentRepo, AuthRepo, BillRepo, CustomerRepo, DemoRepo, HolidayRepo, LeaveRepo,
  NotificationRepo, OrderRepo, PaymentRepo, ProductRepo, SettingsRepo, StandingOrderRepo, StoreEvent,
} from '../repositories';
import { currentSession, dataRequest, signIn, signOut } from './client';

type Filter = [column: string, expression: string];
type Row = Record<string, unknown>;
const pageSize = 500;

function encode(row: object): Row {
  return Object.fromEntries(Object.entries(row).map(([key, value]) => [
    key.replace(/[A-Z]/g, (character) => '_' + character.toLowerCase()), value ?? null,
  ]));
}

function decode<T>(row: Row): T {
  return Object.fromEntries(Object.entries(row).map(([key, value]) => [
    key.replace(/_([a-z])/g, (_, character: string) => character.toUpperCase()), value ?? undefined,
  ])) as T;
}

function path(table: string, filters: Filter[] = []): string {
  const query = filters.map(([column, expression]) => `${encodeURIComponent(column)}=${encodeURIComponent(expression)}`).join('&');
  return query ? `${table}?${query}` : table;
}

const eq = (column: string, value: string | boolean): Filter => [column, `eq.${value}`];
function range(column: string, start?: DateString, end?: DateString): Filter[] {
  const filters: Filter[] = [];
  if (start) filters.push([column, `gte.${start}`]);
  if (end) filters.push([column, `lte.${end}`]);
  return filters;
}

async function list<T>(table: string, filters: Filter[] = []): Promise<T[]> {
  const results: T[] = [];
  for (let offset = 0; ; offset += pageSize) {
    const rows = await dataRequest<Row[]>(path(table, [...filters, ['order', 'id.asc'], ['limit', String(pageSize)], ['offset', String(offset)]]));
    results.push(...rows.map(decode<T>));
    if (rows.length < pageSize) return results;
  }
}

async function find<T>(table: string, filters: Filter[]): Promise<T | null> {
  const [row] = await dataRequest<Row[]>(path(table, [...filters, ['limit', '1']]));
  return row ? decode<T>(row) : null;
}

function required<T>(rows: T[]): T {
  if (!rows.length) throw new Error('The record is unavailable or you do not have permission to change it.');
  return rows[0];
}

let onChange: (events: StoreEvent[]) => void = () => {};
export function setChangeListener(listener: typeof onChange) {
  onChange = listener;
}

async function mutate<T>(
  table: string, method: 'POST' | 'PATCH' | 'DELETE', data: object | object[] | undefined,
  filters: Filter[], events: StoreEvent[], upsert = false,
): Promise<T[]> {
  const rows = await dataRequest<Row[]>(path(table, filters), {
    method,
    headers: { Prefer: upsert ? 'resolution=merge-duplicates,return=representation' : 'return=representation' },
    body: data === undefined ? undefined : JSON.stringify(Array.isArray(data) ? data.map(encode) : encode(data)),
  });
  onChange(events);
  return rows.map(decode<T>);
}

async function rpc<T>(name: string, args: object, events: StoreEvent[] = []): Promise<T> {
  const value = await dataRequest<T>(`rpc/${name}`, { method: 'POST', body: JSON.stringify(args) });
  if (events.length) onChange(events);
  return value;
}

async function rpcRecord<T>(name: string, args: object, events: StoreEvent[]): Promise<T> {
  const row = await rpc<Row | Row[]>(name, args, events);
  return decode(Array.isArray(row) ? required(row) : row);
}

function insert<T>(table: string, data: object, events: StoreEvent[]): Promise<T> {
  return mutate<T>(table, 'POST', data, [], events).then(required);
}
function patch<T>(table: string, id: string | boolean, data: object, events: StoreEvent[]): Promise<T> {
  return mutate<T>(table, 'PATCH', data, [eq('id', id)], events).then(required);
}
async function remove(table: string, id: string, events: StoreEvent[], filters: Filter[] = []) {
  required(await mutate(table, 'DELETE', undefined, [eq('id', id), ...filters], events));
}

async function profile(id: string) {
  const user = await find<User>('staff_profiles', [eq('id', id)]);
  return user ? { user } : null;
}

export const auth: AuthRepo = {
  getUsers: () => list('staff_profiles'),
  async getCurrentSession() {
    const session = await currentSession();
    if (!session) return null;
    const result = await profile(session.user.id);
    if (!result) await signOut();
    return result;
  },
  async login(email, password) {
    if (!password) throw new Error('Enter your email and password.');
    const session = await signIn(email.trim(), password);
    try {
      const result = await profile(session.user.id);
      if (!result) throw new Error('This account needs an active Dairy Ledger staff profile.');
      return result;
    } catch (error) {
      await signOut();
      throw error;
    }
  },
  logout: signOut,
};

const agentEvents: StoreEvent[] = ['agents:changed'];
const customerEvents: StoreEvent[] = ['customers:changed'];
const productEvents: StoreEvent[] = ['products:changed'];
const holidayEvents: StoreEvent[] = ['holidays:changed'];
const orderEvents: StoreEvent[] = ['orders:changed','payments:changed','bills:changed','notifications:changed'];
const leaveEvents: StoreEvent[] = ['leaves:changed','orders:changed','notifications:changed'];
const billEvents: StoreEvent[] = ['bills:changed'];
const paymentEvents: StoreEvent[] = ['payments:changed','bills:changed'];
const notificationEvents: StoreEvent[] = ['notifications:changed'];
const settingsEvents: StoreEvent[] = ['settings:changed'];

export const agents: AgentRepo = {
  getAll: () => list('agents'),
  getById: (id) => find('agents', [eq('id',id)]),
  create: (data) => insert('agents', data, agentEvents),
  update: (id,data) => patch('agents', id, data, agentEvents),
  deactivate: (id) => patch('agents', id, { isActive: false }, agentEvents),
  delete: (id,replacementId) => rpc('archive_ledger_agent', { agent: id, replacement: replacementId ?? null },
    [...agentEvents,...customerEvents,...leaveEvents]),
};

export const customers: CustomerRepo = {
  getAll: () => list('customers'),
  getByAgent: (id) => list('customers', [eq('agent_id',id)]),
  getById: (id) => find('customers', [eq('id',id)]),
  create: (data) => insert('customers', data, customerEvents),
  update: (id,data) => patch('customers', id, data, customerEvents),
  stop: (id) => patch('customers', id, { status: 'stopped' }, customerEvents),
  restart: (id) => patch('customers', id, { status: 'active' }, customerEvents),
  bulkAssignAgent: (ids,agentId) => ids.length
    ? mutate('customers','PATCH',{ agentId },[['id', `in.(${ids.join(',')})`]],customerEvents)
    : Promise.resolve([]),
};

export const products: ProductRepo = {
  getAll: () => list('products'),
  getById: (id) => find('products',[eq('id',id)]),
  getPrices: (id) => list('product_prices',[eq('product_id',id)]),
  async getCurrentPrice(id,date) {
    const [row] = await dataRequest<Row[]>(path('product_prices', [
      eq('product_id',id),['effective_from',`lte.${date}`],['order','effective_from.desc'],['limit','1'],
    ]));
    return row ? decode(row) : null;
  },
  async getAllCurrentPrices(date) {
    const prices = await list<ProductPrice>('product_prices',[['effective_from',`lte.${date}`]]);
    const latest = new Map<string, ProductPrice>();
    for (const entry of prices) {
      const previous = latest.get(entry.productId);
      if (!previous || entry.effectiveFrom > previous.effectiveFrom) latest.set(entry.productId,entry);
    }
    return [...latest.values()];
  },
  create: (data,price) => rpcRecord('save_ledger_product',{ product_id: null, data: encode(data), price: price ? encode(price) : null },productEvents),
  update: (id,data,price) => rpcRecord('save_ledger_product',{ product_id: id, data: encode(data), price: price ? encode(price) : null },productEvents),
  async delete(id) {
    await products.update(id,{ isArchived: true, isAvailable: false });
  },
  setPrice: (productId,pricePaise,effectiveFrom) => mutate<ProductPrice>('product_prices','POST',{ productId,pricePaise,effectiveFrom },
    [['on_conflict','product_id,effective_from']],productEvents,true).then(required),
};

export const standingOrders: StandingOrderRepo = {
  getByCustomer: (id) => list('standing_orders',[eq('customer_id',id)]),
  getAll: () => list('standing_orders'),
  create: (data) => insert('standing_orders',data,customerEvents),
  update: (id,data) => patch('standing_orders',id,data,customerEvents),
  delete: (id) => remove('standing_orders',id,customerEvents),
};

function activeOn(date: DateString): Filter[] {
  return [['start_date',`lte.${date}`],['end_date',`gte.${date}`]];
}

export const holidays: HolidayRepo = {
  getAll: () => list('holidays'),
  getByCustomer: (id) => list('holidays',[eq('customer_id',id)]),
  getActiveOnDate: (date) => list('holidays',activeOn(date)),
  create: (data) => insert('holidays',data,holidayEvents),
  update: (id,data) => patch('holidays',id,data,holidayEvents),
  delete: (id) => remove('holidays',id,holidayEvents),
};

export const leaves: LeaveRepo = {
  getAll: () => list('leaves'),
  getByAgent: (id) => list('leaves',[eq('agent_id',id)]),
  getActiveOnDate: (date) => list('leaves',[...activeOn(date),eq('status','approved')]),
  create: (data) => insert('leaves',data,leaveEvents),
  approve: (id,substituteAgentId) => rpcRecord('approve_ledger_leave',{ leave_id: id, substitute_id: substituteAgentId },leaveEvents),
  reject: (id) => patch('leaves',id,{ status: 'rejected', substituteAgentId: undefined },leaveEvents),
  update: (id,data) => patch('leaves',id,data,leaveEvents),
};

const generateOrders = (date: DateString) => rpc<number>('generate_ledger_orders',{ for_date: date });

async function signedInRole() {
  const account = await auth.getCurrentSession();
  if (!account) throw new Error('Sign in with an active staff account.');
  return account.user.role;
}

export const orders: OrderRepo = {
  getScheduledByDate: (date) => list('orders', [eq('date', date)]),
  getByDateRange: (start, end) => list('orders', range('date', start, end)),
  async getByDate(date) {
    if (date === today()) await generateOrders(date);
    return list('orders',[eq('date',date)]);
  },
  async getByAgent(id,date) {
    if (date === today()) await generateOrders(date);
    return list('orders',[eq('agent_id',id),eq('date',date)]);
  },
  getByAgentInRange: (id,start,end) => list('orders',[eq('agent_id',id),...range('date',start,end)]),
  getByCustomer: (id,start,end) => list('orders',[eq('customer_id',id),...range('date',start,end)]),
  getById: (id) => find('orders',[eq('id',id)]),
  async create(data) {
    if (await signedInRole() === 'owner') return insert('orders',data,orderEvents);
    return rpcRecord('save_agent_order',{ order_id: null, data: encode(data) },orderEvents);
  },
  async update(id,data) {
    if (await signedInRole() === 'owner') return patch('orders',id,{ ...data, updatedAt: new Date().toISOString() },orderEvents);
    return rpcRecord('save_agent_order',{ order_id: id, data: encode(data) },orderEvents);
  },
  bulkCreate: (data) => data.length ? mutate('orders','POST',data,[],orderEvents) : Promise.resolve([]),
  delete: (id) => remove('orders',id,orderEvents),
};

export const bills: BillRepo = {
  getAll: () => list('bills'),
  getByCustomer: (id) => list('bills',[eq('customer_id',id)]),
  getById: (id) => find('bills',[eq('id',id)]),
  getByPeriod: (id,start,end) => find('bills',[eq('customer_id',id),eq('period_start',start),eq('period_end',end)]),
  create: (data) => insert('bills',data,billEvents),
  update: (id,data) => patch('bills',id,data,billEvents),
  issueForMonth: (id,date) => rpcRecord('issue_ledger_bill',{ customer: id, month_date: date },billEvents),
  upsertForPeriod: (data) => mutate<Bill>('bills','POST',data,[['on_conflict','customer_id,period_start,period_end']],billEvents,true).then(required),
  delete: (id) => remove('bills',id,billEvents),
};

const manualPayment: Filter = ['source_order_id','is.null'];
export const payments: PaymentRepo = {
  getAll: () => list('payments'),
  getByCustomer: (id) => list('payments',[eq('customer_id',id)]),
  getById: (id) => find('payments',[eq('id',id)]),
  getByDateRange: (start,end) => list('payments',range('date',start,end)),
  create: (data) => insert('payments',data,paymentEvents),
  update: (id,data) => mutate<Payment>('payments','PATCH',data,[eq('id',id),manualPayment],paymentEvents).then(required),
  delete: (id) => remove('payments',id,paymentEvents,[manualPayment]),
};

export const notifications: NotificationRepo = {
  getAll: () => list('notifications'),
  getUnread: () => list('notifications',[eq('is_read',false)]),
  create: (data) => insert('notifications',data,notificationEvents),
  markRead: (id) => patch('notifications',id,{ isRead: true },notificationEvents),
  async markAllRead() {
    await mutate('notifications','PATCH',{ isRead: true },[eq('is_read',false)],notificationEvents);
  },
  delete: (id) => remove('notifications',id,notificationEvents),
};

export const settings: SettingsRepo = {
  async get() {
    const row = await find<Awaited<ReturnType<SettingsRepo['get']>>>('shop_settings',[eq('id',true)]);
    if (!row) throw new Error('Shop settings are unavailable.');
    return { ...row, deliveryCutoffTime: row.deliveryCutoffTime.slice(0,5) };
  },
  async update(data) {
    const row = await patch<Awaited<ReturnType<SettingsRepo['get']>>>('shop_settings',true,data,settingsEvents);
    return { ...row, deliveryCutoffTime: row.deliveryCutoffTime.slice(0,5) };
  },
};

export const tools: DemoRepo = {
  async reset() { throw new Error('Demo reset is available only with demo data.'); },
  async generateOrders(date) {
    const count = await generateOrders(date);
    onChange(orderEvents);
    return count;
  },
};
