import { addDays, today } from '../../domain/dates';
import { deliverySkipKey } from '../../domain/deliveryPlanning';
import { resolveAgent } from '../../domain/orderGeneration';
import type { Customer, DateString } from '../../domain/types';
import type { DeliveryPlanningRepo } from '../repositories';
import { delay, getState, setState, type StoreState } from './store';

function activeStaff(state: StoreState) {
  const user = state.users.find((entry) => entry.id === state.currentUserId);
  if (!user || (user.role === 'agent' && !state.agents.some((agent) => agent.id === user.agentId && agent.isActive && !agent.isArchived))) {
    throw new Error('Sign in as the owner or an active delivery agent.');
  }
  return user;
}

function routeCustomers(state: StoreState, agentId: string) {
  const date = today();
  const routeOrders = new Set(state.orders.filter((order) => order.agentId === agentId && order.date === date).map((order) => order.customerId));
  const customers = state.customers.filter((customer) => customer.status === 'active' &&
    (customer.agentId === agentId || routeOrders.has(customer.id) || resolveAgent(customer.agentId, date, state.leaves) === agentId));
  const order = new Map((state.routeSequences?.[agentId] ?? []).map((id, index) => [id, index]));
  return customers.sort((a, b) =>
    (order.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (order.get(b.id) ?? Number.MAX_SAFE_INTEGER) ||
    a.name.localeCompare(b.name));
}

function canManageDelivery(state: StoreState, agentId: string, customer: Customer, date: DateString) {
  return customer.agentId === agentId || resolveAgent(customer.agentId, date, state.leaves) === agentId ||
    state.orders.some((order) => order.customerId === customer.id && order.agentId === agentId && order.date === date);
}

export const mockDeliveryPlanningRepo: DeliveryPlanningRepo = {
  async getRoute(agentId) {
    await delay();
    const state = await getState();
    const user = activeStaff(state);
    if (user.role !== 'owner' && user.agentId !== agentId) throw new Error('Choose your own route.');
    return routeCustomers(state, agentId).map((customer) => ({ ...customer }));
  },

  async saveRoute(agentId, customerIds) {
    await delay();
    await setState((state) => {
      const user = activeStaff(state);
      if (user.role !== 'owner' && user.agentId !== agentId) throw new Error('Choose your own route.');
      const allowed = new Set(routeCustomers(state, agentId).map((customer) => customer.id));
      if (new Set(customerIds).size !== customerIds.length || customerIds.some((id) => !allowed.has(id))) {
        throw new Error('The route has changed. Reload it and try again.');
      }
      return { ...state, routeSequences: { ...state.routeSequences, [agentId]: [...customerIds] } };
    }, 'delivery-planning:changed');
  },

  async getSkips(date) {
    await delay();
    const state = await getState();
    const user = activeStaff(state);
    const allowed = user.role === 'agent' ? new Set(state.customers.filter((customer) =>
      canManageDelivery(state, user.agentId ?? '', customer, date)).map((customer) => customer.id)) : null;
    return Object.values(state.deliverySkips ?? {}).filter((skip) =>
      skip.date === date && (!allowed || allowed.has(skip.customerId))).map((skip) => ({ ...skip }));
  },

  async setSkipped(customerId, date, skipped) {
    await delay();
    await setState((state) => {
      const user = activeStaff(state);
      const customer = state.customers.find((entry) => entry.id === customerId);
      if (!customer || !/^\d{4}-\d{2}-\d{2}$/.test(date) || addDays(date, 0) !== date || date < today()) {
        throw new Error('Choose a customer and a date from today onward.');
      }
      if (user.role === 'agent' && !canManageDelivery(state, user.agentId ?? '', customer, date)) {
        throw new Error('You can skip deliveries for customers on your route.');
      }
      const deliverySkips = { ...state.deliverySkips };
      const key = deliverySkipKey(customerId, date);
      if (skipped) deliverySkips[key] = { customerId, date };
      else delete deliverySkips[key];
      return { ...state, deliverySkips };
    }, ['delivery-planning:changed', 'orders:changed']);
  },
};
