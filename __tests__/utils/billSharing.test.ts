import { File, Paths } from 'expo-file-system';
import * as Linking from 'expo-linking';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { buildSeedData } from '../../src/data/mock/seed';
import { generateAndShareBillPdf } from '../../src/utils/pdf';
import { buildInvoice } from '../../src/utils/invoice';
import { renderInvoiceHtml } from '../../src/utils/invoiceHtml';
import { openWhatsAppChat } from '../../src/utils/whatsapp';
import { buildAgentBillSummary } from '../../src/domain/agentBillSummary';
import { addDays } from '../../src/domain/dates';

jest.mock('expo-file-system', () => ({
  File: jest.fn(),
  Paths: { cache: { uri: 'file:///cache/ExperienceData/milkapp/' } },
}));
jest.mock('expo-print', () => ({
  printToFileAsync: jest.fn(),
  printAsync: jest.fn(),
}));
jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(),
  shareAsync: jest.fn(),
}));
jest.mock('expo-linking', () => ({
  openURL: jest.fn(),
}));

const seed = buildSeedData();
const bill = seed.bills[0];
const customer = seed.customers.find((entry) => entry.id === bill.customerId)!;
const settings = seed.settings;
const invoice = buildInvoice({ bill, customer, settings, products: seed.products, language: 'en' });

afterEach(() => jest.restoreAllMocks());

test('agent summary counts each assigned customer once and subtracts payments after the selected bill', () => {
  const date = addDays(bill.periodEnd, 2);
  const amount = 10000;
  const summary = buildAgentBillSummary(customer.agentId, date, seed.customers, [bill], [
    { id: 'later', customerId: customer.id, amountPaise: amount, mode: 'cash', date, allocations: [], createdAt: date },
    { id: 'future', customerId: customer.id, amountPaise: amount, mode: 'cash', date: addDays(date, 1), allocations: [], createdAt: date },
  ]);
  expect(summary.rows).toHaveLength(seed.customers.filter((entry) => entry.agentId === customer.agentId).length);
  expect(summary.rows.find((row) => row.customer.id === customer.id)).toMatchObject({ status: 'partial', lastPayment: date });
  expect(summary.count).toBe(1);
  expect(summary.pendingPaise).toBe(bill.totalDuePaise - amount);
});

test('writes the generated Android invoice PDF to the project cache before sharing', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  const uri = 'file:///cache/Print/invoice.pdf';
  const base64 = 'JVBERi0xLjc=';
  const shareUri = `${Paths.cache.uri}invoice.pdf`;
  const write = jest.fn(async () => {});
  jest.mocked(File).mockImplementationOnce(() => ({ uri: shareUri, write }) as unknown as File);
  jest.mocked(Print.printToFileAsync).mockResolvedValue({ uri, base64, numberOfPages: 1 });
  jest.mocked(Sharing.isAvailableAsync).mockResolvedValue(true);

  await generateAndShareBillPdf(invoice, invoice.copy.invoice_select_whatsapp);

  const [options] = jest.mocked(Print.printToFileAsync).mock.calls[0];
  expect(options?.base64).toBe(true);
  expect(options?.html).toContain(customer.name);
  expect(options?.html).toContain(settings.shopName);
  expect(options?.html).toContain('upi%3A%2F%2Fpay');
  expect(File).toHaveBeenCalledWith(Paths.cache, 'invoice.pdf');
  expect(write).toHaveBeenCalledWith(base64, { encoding: 'base64' });
  expect(Sharing.shareAsync).toHaveBeenCalledWith(shareUri, expect.objectContaining({
    mimeType: 'application/pdf', dialogTitle: invoice.copy.invoice_select_whatsapp,
  }));
});

test('groups bill lines by product and day, counts distinct delivery dates, and retains recorded prices', () => {
  const date = '2026-12-01';
  const item = { date, shift: 'morning' as const, productId: 'prod-1', quantity: 1, unitPricePaise: 7600, lineTotalPaise: 7600 };
  const invoice = buildInvoice({
    customer: { ...customer, name: 'A & B <Dairy>' }, settings, products: seed.products, language: 'en',
    bill: { ...bill, periodStart: date, periodEnd: '2026-12-31', items: [
      item,
      { ...item, shift: 'evening', unitPricePaise: 7700, lineTotalPaise: 7700 },
      { ...item, productId: 'prod-2' },
    ], totalDuePaise: -200 },
  });
  expect(invoice.sections).toHaveLength(2);
  expect(invoice.sections[0].rows).toHaveLength(31);
  expect(invoice.sections[0].rows[0].cells).toEqual(['01', '1', '1', '₹153.00']);
  expect(invoice.sections[0].rows[1].cells).toEqual(['02', '-', '-', '-']);
  expect(invoice.sections[0].rate).toContain('₹76.00–₹77.00');
  expect(invoice.sections[1].columns).toEqual(['Date', 'Morning', 'Evening', 'Amount']);
  expect(invoice.sections[1].rows[0].cells).toEqual(['01', '1', '-', '₹76.00']);
  expect(invoice.totals).toContainEqual(['Delivery days', '1']);
  expect(invoice.balanceLabel).toBe('Credit balance');
  expect(invoice.qrUrl).toBe('');
  const html = renderInvoiceHtml(invoice);
  expect(html.match(/<table>/g)).toHaveLength(4);
  expect(html).toContain('A &amp; B &lt;Dairy&gt;');
});

test.each(['morning', 'evening'] as const)('shows only the %s column for a single-shift bill', (shift) => {
  const singleShift = buildInvoice({
    customer, settings, products: seed.products, language: 'en',
    bill: { ...bill, items: bill.items.filter((item) => item.shift === shift) },
  });
  expect(singleShift.sections).toHaveLength(1);
  expect(singleShift.sections[0].columns).toEqual(['Date', singleShift.copy[`shift_${shift}`], 'Amount']);
});

test('opens a customer chat with no prefilled message and falls back to the web link', async () => {
  const openURL = jest.mocked(Linking.openURL);
  openURL.mockClear().mockRejectedValueOnce(new Error('WhatsApp unavailable')).mockResolvedValueOnce(true);

  await openWhatsAppChat('098765 43210');

  expect(openURL.mock.calls).toEqual([
    ['whatsapp://send?phone=919876543210'],
    ['https://wa.me/919876543210'],
  ]);
});
