import { authRepo, demoRepo, productRepo, supplierRepo } from '../../src/data';
import { prevMonthStart, today } from '../../src/domain/dates';
import { supplierCycle, supplierPurchaseAmounts, type SupplierDetails } from '../../src/domain/suppliers';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn().mockResolvedValue(null),
  setItem: jest.fn().mockResolvedValue(undefined),
}));

const repo = supplierRepo!;

beforeEach(async () => {
  await demoRepo.reset();
  await authRepo.login('user-owner');
});

async function createSupplier() {
  const [product] = await productRepo.getAll();
  const details: SupplierDetails = {
    code: 'S-01', name: 'Farm', phone: '', address: '',
    rates: [{ productId: product.id, kind: 'fixed', unitPaise: 6000 }],
  };
  await repo.saveSupplier(details);
  const { suppliers } = await repo.getAll();
  const supplier = suppliers.find(({ code }) => code === details.code)!;
  return { supplier, productId: product.id, details };
}

async function transactionsFor(supplierId: string) {
  return (await repo.getAll()).transactions.filter((transaction) => transaction.supplierId === supplierId);
}

test('FAT and optional SNF determine the purchase unit price and total', () => {
  const rate = { productId: 'milk', kind: 'fat_snf' as const, fatPaise: 1000, snfPaise: 200 };
  expect(supplierPurchaseAmounts(rate, 10, 4.5, 8.5)).toEqual({ unitPaise: 6200, amountPaise: 62000 });
  expect(supplierPurchaseAmounts({ ...rate, snfPaise: undefined }, 2.5, 4.5)).toEqual({ unitPaise: 4500, amountPaise: 11250 });
  expect(supplierPurchaseAmounts(rate, 1, 4.5)).toEqual({ unitPaise: 4500, amountPaise: 4500 });
  expect(() => supplierPurchaseAmounts(rate, 1, 4.5, 101)).toThrow('SNF');
});

test('monthly carryover combines purchases and payments and deletion recalculates advance credit', async () => {
  const { supplier, productId } = await createSupplier();
  const date = today();
  await repo.saveTransaction(supplier.id, { kind: 'advance', amountPaise: 10000, date: prevMonthStart(date), mode: 'cash' });
  await repo.saveTransaction(supplier.id, { kind: 'purchase', productId, quantity: 3, date });
  const transactions = await transactionsFor(supplier.id);
  expect(supplierCycle(transactions, date)).toMatchObject({ openingPaise: -10000, purchasesPaise: 18000, owedPaise: 8000, creditPaise: 0 });
  await repo.saveTransaction(supplier.id, { kind: 'payment', amountPaise: 9000, date, mode: 'upi' });
  const paid = await transactionsFor(supplier.id);
  expect(supplierCycle(paid, date)).toMatchObject({ paidPaise: 9000, owedPaise: 0, creditPaise: 1000 });
  const purchase = paid.find((entry) => entry.kind === 'purchase')!;
  await repo.deleteTransaction(supplier.id, purchase.id);
  expect(supplierCycle(await transactionsFor(supplier.id), date)).toMatchObject({ owedPaise: 0, creditPaise: 19000 });
});

test('editing a supplier rate preserves previous rates, and deleting the supplier retains history', async () => {
  const { supplier, details, productId } = await createSupplier();
  const purchase = { kind: 'purchase' as const, productId, quantity: 1, date: today() };
  await repo.saveTransaction(supplier.id, purchase);
  const [original] = await transactionsFor(supplier.id);
  await repo.saveSupplier({ ...details, rates: [{ productId, kind: 'fixed', unitPaise: 6800 }] }, supplier.id);
  await repo.saveTransaction(supplier.id, { ...purchase, quantity: 2 }, original.id);
  await repo.saveTransaction(supplier.id, purchase);
  await repo.archiveSupplier(supplier.id);
  const data = await repo.getAll();
  expect(data.suppliers.find(({ id }) => id === supplier.id)?.archived).toBe(true);
  expect(data.transactions.filter(({ supplierId }) => supplierId === supplier.id).map(({ amountPaise }) => amountPaise)).toEqual([12000, 6800]);
});

test('a delivery agent cannot read or change supplier records', async () => {
  const { supplier } = await createSupplier();
  await authRepo.login('user-ramesh');
  await expect(repo.getAll()).rejects.toThrow('Only the owner');
  await expect(repo.archiveSupplier(supplier.id)).rejects.toThrow('Only the owner');
});

test('correcting the supplier recalculates the purchase and moves the balance in one edit', async () => {
  const { supplier, productId, details } = await createSupplier();
  await repo.saveSupplier({
    ...details, name: 'Second farm', code: 'S-02',
    rates: [{ kind: 'fat_snf', productId, fatPaise: 1000, snfPaise: 200 }],
  });
  const date = today();
  await repo.saveTransaction(supplier.id, { kind: 'purchase', productId, quantity: 2, date });
  const original = await repo.getAll();
  const other = original.suppliers.find((entry) => entry.code === 'S-02')!;
  const purchase = original.transactions.find(({ supplierId }) => supplierId === supplier.id)!;
  await repo.saveTransaction(other.id, { kind: 'purchase', productId, quantity: 2, fat: 4.6, date, note: 'Morning purchase' }, purchase.id);

  const transactions = (await repo.getAll()).transactions.filter(({ supplierId }) => supplierId === supplier.id || supplierId === other.id);
  expect(transactions).toHaveLength(1);
  expect(transactions[0]).toMatchObject({ id: purchase.id, supplierId: other.id, amountPaise: 9200, note: 'Morning purchase' });
  expect(supplierCycle(transactions.filter(({ supplierId }) => supplierId === supplier.id), date).owedPaise).toBe(0);
  expect(supplierCycle(transactions.filter(({ supplierId }) => supplierId === other.id), date).owedPaise).toBe(9200);
});
