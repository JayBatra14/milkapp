/**
 * Pure TypeScript types for Dairy Ledger.
 * Zero external runtime dependencies.
 */

/** Integer paise (100 paise = 1 INR). Never use floating point numbers for currency. */
export type Paise = number;

/** Date-only string in IST timezone: "YYYY-MM-DD" */
export type DateString = string;

export type Shift = 'morning' | 'evening';
export type UserRole = 'owner' | 'agent';
export type CustomerStatus = 'active' | 'stopped';
export type DeliveryStatus = 'pending' | 'delivered' | 'not_delivered';

export type NotDeliveredReason =
  | 'customer_not_home'
  | 'customer_on_holiday'
  | 'refused'
  | 'other';

export type ProductUnit = 'litre' | 'kg' | 'packet' | 'piece';
export type LeaveStatus = 'pending' | 'approved' | 'rejected';
export type BillStatus = 'draft' | 'issued' | 'paid' | 'partially_paid';
export type PaymentMode = 'cash' | 'upi' | 'bank' | 'cheque';
export type CustomerEntryKind = 'payment' | 'advance' | 'previous_due';
export type AgentPayoutPeriod = 'daily' | 'monthly';

export interface AgentPayout {
  id?: string;
  agentId: string;
  period: AgentPayoutPeriod;
  /** Delivery date for daily payouts, first day of the month for monthly payouts. */
  periodStart: DateString;
  amountPaise: Paise;
  paidOn?: DateString;
  mode?: PaymentMode;
  note?: string;
}

export type NotificationType =
  | 'delivery_not_delivered'
  | 'leave_request'
  | 'leave_approved'
  | 'leave_rejected'
  | 'bill_generated';

export interface ShopSettings {
  shopName: string;
  upiId: string;
  address: string;
  phone: string;
  language: 'en' | 'hi';
  agentsCanChangeQty: boolean;
  deliveryCutoffTime: string; // "HH:MM" 24-hour format
}

export interface User {
  id: string;
  name: string;
  role: UserRole;
  phone?: string;
  agentId?: string; // set when role === 'agent'
}

export interface Agent {
  id: string;
  name: string;
  phone: string;
  area: string;
  location?: DeliveryLocation;
  nameHi?: string;
  areaHi?: string;
  isActive: boolean;
  isArchived?: boolean;
  createdAt: DateString;
}

export interface Product {
  id: string;
  nameHi: string;
  nameEn: string;
  unit: ProductUnit;
  isAvailable: boolean;
  isArchived?: boolean;
}

/** Price is versioned by effectiveFrom date. Historical orders keep their snapshot unitPricePaise. */
export interface ProductPrice {
  id: string;
  productId: string;
  pricePaise: Paise;
  effectiveFrom: DateString;
}

export interface CustomerRate {
  customerId: string;
  productId: string;
  effectiveFrom: DateString;
  pricePaise: Paise | null;
}

export interface DeliveryLocation {
  latitude: number;
  longitude: number;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  address: string;
  landmark?: string;
  deliveryLocation?: DeliveryLocation;
  agentId: string;
  status: CustomerStatus;
  /** Positive = customer owes money; negative = advance received */
  openingBalancePaise: Paise;
  openingBalanceDate: DateString;
  createdAt: DateString;
}

/** Weekdays: 0=Sun, 1=Mon, ..., 6=Sat. Empty array [] means every day. */
export interface StandingOrderLine {
  id: string;
  customerId: string;
  productId: string;
  quantity: number;
  shift: Shift;
  weekdays: number[];
  isActive: boolean;
}

export interface CustomerHoliday {
  id: string;
  customerId: string;
  startDate: DateString;
  endDate: DateString;
  note?: string;
}

export interface DeliverySkip {
  customerId: string;
  date: DateString;
}

export interface AgentLeave {
  id: string;
  agentId: string;
  startDate: DateString;
  endDate: DateString;
  reason: string;
  status: LeaveStatus;
  substituteAgentId?: string; // Required when approved
  createdAt: DateString;
}

export interface OrderItem {
  productId: string;
  quantity: number;
  /** Snapshot of unit price at order creation */
  unitPricePaise: Paise;
}

export interface Order {
  id: string;
  customerId: string;
  agentId: string; // Responsible agent (substitute if on leave)
  date: DateString;
  shift: Shift;
  status: DeliveryStatus;
  items: OrderItem[];
  notDeliveredReason?: NotDeliveredReason;
  notDeliveredNote?: string;
  cashCollectedPaise?: Paise;
  bottlesGiven?: number;
  generated?: boolean;
  scheduleLocked?: boolean;
  deliveredAt?: string; // ISO string
  createdAt: string;
  updatedAt: string;
}

export interface BillItem {
  date: DateString;
  shift: Shift;
  productId: string;
  quantity: number;
  unitPricePaise: Paise;
  lineTotalPaise: Paise;
}

export interface Bill {
  id: string;
  customerId: string;
  periodStart: DateString;
  periodEnd: DateString;
  items: BillItem[];
  subtotalPaise: Paise;
  /** Carried-forward previous balance */
  openingBalancePaise: Paise;
  paymentsDuringPeriodPaise: Paise;
  totalDuePaise: Paise; // subtotal + opening - payments
  status: BillStatus;
  issuedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentAllocation {
  billId: string;
  amountPaise: Paise;
}

export interface Payment {
  id: string;
  customerId: string;
  amountPaise: Paise;
  mode: PaymentMode;
  kind?: CustomerEntryKind;
  date: DateString;
  note?: string;
  sourceOrderId?: string; // Cash collected on a delivery
  /** A single payment can be split across multiple bills */
  allocations: PaymentAllocation[];
  createdAt: string;
}

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  relatedId?: string;
  isRead: boolean;
  createdAt: string;
}

export interface AgentStats {
  agentId: string;
  total: number;
  delivered: number;
  pending: number;
  notDelivered: number;
}

export interface DashboardStats {
  date: DateString;
  totalOrders: number;
  deliveredOrders: number;
  pendingOrders: number;
  notDeliveredOrders: number;
  cashCollectedPaise: Paise;
  totalOutstandingPaise: Paise;
  productTotals: Record<string, number>; // productId -> quantity
  perAgent: AgentStats[];
}
