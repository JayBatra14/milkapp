import { getState, setState, delay, genId } from './store';
import { Product, ProductPrice, DateString } from '../../domain/types';
import { ProductRepo } from '../repositories/index';
import { findEffectivePrice } from '../../domain/orderGeneration';

type Price = Pick<ProductPrice, 'pricePaise' | 'effectiveFrom'>;

function addPrice(prices: ProductPrice[], productId: string, price: Price): ProductPrice[] {
  if (!Number.isSafeInteger(price.pricePaise) || price.pricePaise < 0) throw new Error('Enter a valid price.');
  return [...prices, { ...price, productId, id: genId('price') }];
}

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
    return JSON.parse(JSON.stringify(findEffectivePrice(productId, date, s.productPrices) ?? null));
  }

  async getAllCurrentPrices(date: DateString): Promise<ProductPrice[]> {
    await delay();
    const s = await getState();
    const prices: ProductPrice[] = [];
    for (const p of s.products) {
      const price = findEffectivePrice(p.id, date, s.productPrices);
      if (price) prices.push(price);
    }
    return JSON.parse(JSON.stringify(prices));
  }

  async create(data: Omit<Product, 'id'>, price?: Price): Promise<Product> {
    await delay();
    const product: Product = { ...data, id: genId('prod') };
    await setState((prev) => ({ ...prev, products: [...prev.products, product],
      productPrices: price ? addPrice(prev.productPrices, product.id, price) : prev.productPrices,
    }), 'products:changed');
    return JSON.parse(JSON.stringify(product));
  }

  async update(id: string, patch: Partial<Product>, price?: Price): Promise<Product> {
    await delay();
    let updated: Product | undefined;
    await setState((prev) => {
      const products = prev.products.map((p) => {
        if (p.id !== id) return p;
        if (p.isArchived) throw new Error('This product has been deleted.');
        updated = { ...p, ...patch, id };
        return updated;
      });
      if (!updated) throw new Error(`Product ${id} not found`);
      return { ...prev, products, productPrices: price ? addPrice(prev.productPrices, id, price) : prev.productPrices };
    }, 'products:changed');
    if (!updated) throw new Error(`Product ${id} not found`);
    return JSON.parse(JSON.stringify(updated));
  }

  async setPrice(productId: string, pricePaise: number, effectiveFrom: DateString): Promise<ProductPrice> {
    await delay();
    let price!: ProductPrice;
    await setState((prev) => {
      if (!prev.products.some((product) => product.id === productId && !product.isArchived)) throw new Error('Product not found.');
      const productPrices = addPrice(prev.productPrices, productId, { pricePaise, effectiveFrom });
      price = productPrices[productPrices.length - 1];
      return { ...prev, productPrices };
    }, 'products:changed');
    return price;
  }

  async delete(id: string): Promise<void> {
    await delay();
    await setState((state) => ({ ...state, products: state.products.map((product) => product.id === id
      ? { ...product, isArchived: true, isAvailable: false } : product),
    }), 'products:changed');
  }
}

export const mockProductRepo = new MockProductRepo();
