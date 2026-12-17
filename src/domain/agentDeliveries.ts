import { multiplyPaise } from './money';
import type { Order } from './types';

export interface ProductDeliveryTotal {
  quantity: number;
  valuePaise: number;
}

export function summarizeAgentDeliveries(orders: readonly Order[]) {
  const agents = new Map<string, {
    completed: number;
    total: number;
    valuePaise: number;
    products: Map<string, ProductDeliveryTotal>;
  }>();
  for (const order of orders) {
    let agent = agents.get(order.agentId);
    if (!agent) {
      agent = { completed: 0, total: 0, valuePaise: 0, products: new Map() };
      agents.set(order.agentId, agent);
    }
    agent.total += 1;
    if (order.status !== 'delivered') continue;
    agent.completed += 1;
    for (const item of order.items) {
      const valuePaise = multiplyPaise(item.unitPricePaise, item.quantity);
      const product = agent.products.get(item.productId) ?? { quantity: 0, valuePaise: 0 };
      product.quantity += item.quantity;
      product.valuePaise += valuePaise;
      agent.products.set(item.productId, product);
      agent.valuePaise += valuePaise;
    }
  }
  return agents;
}
