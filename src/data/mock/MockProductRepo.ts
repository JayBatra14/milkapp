import { getState, setState, delay, genId } from './store';
import { Product, ProductPrice, DateString } from '../../domain/types';
import { ProductRepo } from '../repositories/index';

export class MockProductRepo implements ProductRepo {
  async getAll(): Promise<Product[]> {
    await delay();
    const s = await getState();
    return JSON.parse(JSON.stringify(s.products));
  }

  async getById(id: string): Promise<Product | null> {
    await delay();
    const s = await getState();
    const p = s.products.find((prod) => prod.id === id);
    return JSON.parse(JSON.stringify(p ?? null));
  }

  async getPrices(productId: string): Promise<ProductPrice[]> {
    await delay();
    const s = await getState();
    return JSON.parse(JSON.stringify(s.productPrices.filter((pp) => pp.productId === productId)));
  }

  async getCurrentPrice(productId: string, date: DateString): Promise<ProductPrice | null> {
    await delay();
    const s = await getState();
    const applicable = s.productPrices
      .filter((p) => p.productId === productId && p.effectiveFrom <= date)
      .sort((a, b) => (a.effectiveFrom < b.effectiveFrom ? 1 : -1));
    return JSON.parse(JSON.stringify(applicable[0] ?? null));
  }

  async getAllCurrentPrices(date: DateString): Promise<ProductPrice[]> {
    await delay();
    const s = await getState();
    const prices: ProductPrice[] = [];
    for (const p of s.products) {
      const applicable = s.productPrices
        .filter((pp) => pp.productId === p.id && pp.effectiveFrom <= date)
        .sort((a, b) => (a.effectiveFrom < b.effectiveFrom ? 1 : -1));
      if (applicable[0]) prices.push(applicable[0]);
    }
    return JSON.parse(JSON.stringify(prices));
  }

  async create(data: Omit<Product, 'id'>): Promise<Product> {
    await delay();
    const product: Product = { ...data, id: genId('prod') };
    await setState((prev) => ({ ...prev, products: [...prev.products, product] }), 'products:changed');
    return JSON.parse(JSON.stringify(product));
  }

  async update(id: string, patch: Partial<Product>): Promise<Product> {
    await delay();
    let updated: Product | undefined;
    await setState((prev) => {
      const products = prev.products.map((p) => {
        if (p.id !== id) return p;
        updated = { ...p, ...patch, id };
        return updated;
      });
      return { ...prev, products };
    }, 'products:changed');
    if (!updated) throw new Error(`Product ${id} not found`);
    return JSON.parse(JSON.stringify(updated));
  }

  async setPrice(productId: string, pricePaise: number, effectiveFrom: DateString): Promise<ProductPrice> {
    await delay();
    const price: ProductPrice = { id: genId('price'), productId, pricePaise, effectiveFrom };
    await setState((prev) => ({ ...prev, productPrices: [...prev.productPrices, price] }), 'products:changed');
    return JSON.parse(JSON.stringify(price));
  }
}

export const mockProductRepo = new MockProductRepo();
