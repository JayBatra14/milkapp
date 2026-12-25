import { DateString } from '../../domain/types';
import type { AgentBottleHandoff, BottleBalance } from '../../domain/bottles';
import type { MonthlyEntryChange } from '../../domain/monthlyEntries';
import type { Supplier, SupplierDetails, SupplierTransaction, SupplierTransactionInput } from '../../domain/suppliers';
import {
  Agent, Product, ProductPrice, Customer, StandingOrderLine,
  CustomerHoliday, AgentLeave, Order, Bill, Payment, AppNotification,
  ShopSettings, User, AgentPayout, CustomerRate, Paise, DeliverySkip,
} from '../../domain/types';

// ─── Auth ──────────────────────────────────────────────────────────────────
export interface AuthRepo {
  getUsers(): Promise<User[]>;
  getCurrentSession(): Promise<{ user: User } | null>;
  login(userId: string, password?: string): Promise<{ user: User }>;
  logout(): Promise<void>;
}

// ─── Agent ─────────────────────────────────────────────────────────────────
export interface AgentRepo {
  getAll(): Promise<Agent[]>;
  getById(id: string): Promise<Agent | null>;
  create(data: Omit<Agent, 'id' | 'createdAt'>): Promise<Agent>;
  update(id: string, patch: Partial<Agent>): Promise<Agent>;
  deactivate(id: string): Promise<Agent>;
  delete(id: string, replacementId?: string): Promise<void>;
}

// ─── Customer ──────────────────────────────────────────────────────────────
export interface CustomerRepo {
  getAll(): Promise<Customer[]>;
  getByAgent(agentId: string): Promise<Customer[]>;
  getById(id: string): Promise<Customer | null>;
  create(data: Omit<Customer, 'id' | 'createdAt'>): Promise<Customer>;
  update(id: string, patch: Partial<Customer>): Promise<Customer>;
  stop(id: string): Promise<Customer>;
  restart(id: string): Promise<Customer>;
  bulkAssignAgent(customerIds: string[], agentId: string): Promise<Customer[]>;
}

export type AgentCustomerInput = Pick<Customer, 'name' | 'address' | 'phone' | 'landmark' | 'deliveryLocation'>;

export interface DeliveryPlanningRepo {
  getRoute(agentId: string): Promise<Customer[]>;
  saveRoute(agentId: string, customerIds: string[]): Promise<void>;
  getSkips(date: DateString): Promise<DeliverySkip[]>;
  setSkipped(customerId: string, date: DateString, skipped: boolean): Promise<void>;
}

export interface SupplierRepo {
  getAll(): Promise<{ suppliers: Supplier[]; transactions: SupplierTransaction[] }>;
  saveSupplier(details: SupplierDetails, id?: string): Promise<void>;
  archiveSupplier(id: string): Promise<void>;
  saveTransaction(supplierId: string, details: SupplierTransactionInput, id?: string): Promise<void>;
  deleteTransaction(supplierId: string, id: string): Promise<void>;
}

export interface CustomerRateRepo {
  getCurrentRates(customerId: string, date: DateString): Promise<CustomerRate[]>;
  getEffectivePrices(customerId: string, date: DateString): Promise<ProductPrice[]>;
  setRate(customerId: string, productId: string, pricePaise: Paise | null): Promise<void>;
}

export interface BottleRepo {
  getBalances(): Promise<Record<string, BottleBalance>>;
  setPending(customerId: string, count: number): Promise<void>;
  getAgentHandoffs(): Promise<AgentBottleHandoff[]>;
  saveAgentHandoff(entry: AgentBottleHandoff): Promise<void>;
}

// ─── Product ───────────────────────────────────────────────────────────────
export interface ProductRepo {
  getAll(): Promise<Product[]>;
  getById(id: string): Promise<Product | null>;
  getPrices(productId: string): Promise<ProductPrice[]>;
  getCurrentPrice(productId: string, date: DateString): Promise<ProductPrice | null>;
  getAllCurrentPrices(date: DateString): Promise<ProductPrice[]>;
  create(data: Omit<Product, 'id'>, price?: Pick<ProductPrice, 'pricePaise' | 'effectiveFrom'>): Promise<Product>;
  update(id: string, patch: Partial<Product>, price?: Pick<ProductPrice, 'pricePaise' | 'effectiveFrom'>): Promise<Product>;
  delete(id: string): Promise<void>;
  setPrice(productId: string, pricePaise: number, effectiveFrom: DateString): Promise<ProductPrice>;
}

// ─── Standing Order ────────────────────────────────────────────────────────
export interface StandingOrderRepo {
  getByCustomer(customerId: string): Promise<StandingOrderLine[]>;
  getAll(): Promise<StandingOrderLine[]>;
  create(data: Omit<StandingOrderLine, 'id'>): Promise<StandingOrderLine>;
  update(id: string, patch: Partial<StandingOrderLine>): Promise<StandingOrderLine>;
  delete(id: string): Promise<void>;
}

// ─── Holiday ───────────────────────────────────────────────────────────────
export interface HolidayRepo {
  getAll(): Promise<CustomerHoliday[]>;
  getByCustomer(customerId: string): Promise<CustomerHoliday[]>;
  getActiveOnDate(date: DateString): Promise<CustomerHoliday[]>;
  create(data: Omit<CustomerHoliday, 'id'>): Promise<CustomerHoliday>;
  update(id: string, patch: Partial<CustomerHoliday>): Promise<CustomerHoliday>;
  delete(id: string): Promise<void>;
}

// ─── Leave ─────────────────────────────────────────────────────────────────
export interface LeaveRepo {
  getAll(): Promise<AgentLeave[]>;
  getByAgent(agentId: string): Promise<AgentLeave[]>;
  getActiveOnDate(date: DateString): Promise<AgentLeave[]>;
  create(data: Omit<AgentLeave, 'id' | 'createdAt'>): Promise<AgentLeave>;
  approve(id: string, substituteAgentId: string): Promise<AgentLeave>;
  reject(id: string): Promise<AgentLeave>;
  update(id: string, patch: Partial<AgentLeave>): Promise<AgentLeave>;
}

// ─── Order ─────────────────────────────────────────────────────────────────
export interface OrderRepo {
  getByDate(date: DateString): Promise<Order[]>;
  getScheduledByDate(date: DateString): Promise<Order[]>;
  getByDateRange(start: DateString, end: DateString): Promise<Order[]>;
  getByAgent(agentId: string, date: DateString): Promise<Order[]>;
  getByAgentInRange(agentId: string, start: DateString, end: DateString): Promise<Order[]>;
  getByCustomer(customerId: string, start?: DateString, end?: DateString): Promise<Order[]>;
  getById(id: string): Promise<Order | null>;
  create(data: Omit<Order, 'id' | 'createdAt' | 'updatedAt'>): Promise<Order>;
  update(id: string, patch: Partial<Order>): Promise<Order>;
  bulkCreate(data: Omit<Order, 'id' | 'createdAt' | 'updatedAt'>[]): Promise<Order[]>;
  delete(id: string): Promise<void>;
}

export interface MonthlyEntryRepo {
  getOrders(customerId: string, month: DateString): Promise<Order[]>;
  save(customerId: string, month: DateString, changes: readonly MonthlyEntryChange[]): Promise<void>;
}

export interface AgentPayoutRepo {
  getByMonth(monthStart: DateString): Promise<AgentPayout[]>;
  getByPaymentDateRange(start: DateString, end: DateString): Promise<AgentPayout[]>;
  getByAgent(agentId: string): Promise<AgentPayout[]>;
  record(payout: Omit<AgentPayout, 'id'>): Promise<void>;
  save(payout: AgentPayout): Promise<void>;
}

// ─── Bill ──────────────────────────────────────────────────────────────────
export interface BillRepo {
  getAll(): Promise<Bill[]>;
  getByCustomer(customerId: string): Promise<Bill[]>;
  getById(id: string): Promise<Bill | null>;
  getByPeriod(customerId: string, periodStart: DateString, periodEnd: DateString): Promise<Bill | null>;
  create(data: Omit<Bill, 'id' | 'createdAt' | 'updatedAt'>): Promise<Bill>;
  update(id: string, patch: Partial<Bill>): Promise<Bill>;
  issueForMonth(customerId: string, monthDate: DateString): Promise<Bill>;
  upsertForPeriod(data: Omit<Bill, 'id' | 'createdAt' | 'updatedAt'>): Promise<Bill>;
  delete(id: string): Promise<void>;
}

// ─── Payment ───────────────────────────────────────────────────────────────
export interface PaymentRepo {
  getAll(): Promise<Payment[]>;
  getByCustomer(customerId: string): Promise<Payment[]>;
  getById(id: string): Promise<Payment | null>;
  getByDateRange(start: DateString, end: DateString): Promise<Payment[]>;
  create(data: Omit<Payment, 'id' | 'createdAt'>): Promise<Payment>;
  update(id: string, patch: Partial<Payment>): Promise<Payment>;
  delete(id: string): Promise<void>;
}

// ─── Notification ──────────────────────────────────────────────────────────
export interface NotificationRepo {
  getAll(): Promise<AppNotification[]>;
  getUnread(): Promise<AppNotification[]>;
  create(data: Omit<AppNotification, 'id' | 'createdAt'>): Promise<AppNotification>;
  markRead(id: string): Promise<AppNotification>;
  markAllRead(): Promise<void>;
  delete(id: string): Promise<void>;
}

// ─── Settings ──────────────────────────────────────────────────────────────
export interface SettingsRepo {
  get(): Promise<ShopSettings>;
  update(patch: Partial<ShopSettings>): Promise<ShopSettings>;
}

export type StoreEvent =
  | 'suppliers:changed'
  | 'delivery-planning:changed'
  | 'customer-rates:changed'
  | 'agent-payouts:changed'
  | 'orders:changed'
  | 'customers:changed'
  | 'bottles:changed'
  | 'agent-bottles:changed'
  | 'agents:changed'
  | 'leaves:changed'
  | 'holidays:changed'
  | 'bills:changed'
  | 'payments:changed'
  | 'notifications:changed'
  | 'settings:changed'
  | 'products:changed';

export interface DemoRepo {
  reset(): Promise<void>;
  generateOrders(date: DateString): Promise<number>;
}
