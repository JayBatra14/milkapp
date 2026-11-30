import * as Linking from 'expo-linking';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { buildSeedData } from '../../src/data/mock/seed';
import { generateAndShareBillPdf } from '../../src/utils/pdf';
import { shareBillViaWhatsApp } from '../../src/utils/whatsapp';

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

test('generates an invoice PDF and shares the generated file', async () => {
  const uri = 'file:///tmp/invoice.pdf';
  jest.mocked(Print.printToFileAsync).mockResolvedValue({ uri, numberOfPages: 1 });
  jest.mocked(Sharing.isAvailableAsync).mockResolvedValue(true);

  await generateAndShareBillPdf({ bill, customer, settings, productNames: {} });

  const [options] = jest.mocked(Print.printToFileAsync).mock.calls[0];
  expect(options?.html).toContain(customer.name);
  expect(options?.html).toContain(settings.shopName);
  expect(options?.html).toContain('upi%3A%2F%2Fpay');
  expect(Sharing.shareAsync).toHaveBeenCalledWith(uri, expect.objectContaining({ mimeType: 'application/pdf' }));
});

test('opens a prefilled WhatsApp bill and falls back to the web link', async () => {
  jest.mocked(Linking.openURL)
    .mockRejectedValueOnce(new Error('WhatsApp unavailable'))
    .mockResolvedValueOnce(true);

  await shareBillViaWhatsApp({ bill, customer, settings });

  expect(Linking.openURL).toHaveBeenNthCalledWith(
    1, expect.stringContaining(`whatsapp://send?phone=91${customer.phone}&text=`),
  );
  expect(Linking.openURL).toHaveBeenNthCalledWith(
    2, expect.stringContaining(`https://wa.me/91${customer.phone}?text=`),
  );
  const [webLink] = jest.mocked(Linking.openURL).mock.calls[1];
  expect(decodeURIComponent(webLink)).toContain(customer.name);
});
