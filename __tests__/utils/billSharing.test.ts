import { File, Paths } from 'expo-file-system';
import * as Linking from 'expo-linking';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { buildSeedData } from '../../src/data/mock/seed';
import { generateAndShareBillPdf } from '../../src/utils/pdf';
import { openWhatsAppChat, shareBillViaWhatsApp } from '../../src/utils/whatsapp';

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

afterEach(() => jest.restoreAllMocks());

test('writes the generated Android invoice PDF to the project cache before sharing', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  const uri = 'file:///cache/Print/invoice.pdf';
  const base64 = 'JVBERi0xLjc=';
  const shareUri = `${Paths.cache.uri}invoice.pdf`;
  const write = jest.fn(async () => {});
  jest.mocked(File).mockImplementationOnce(() => ({ uri: shareUri, write }) as unknown as File);
  jest.mocked(Print.printToFileAsync).mockResolvedValue({ uri, base64, numberOfPages: 1 });
  jest.mocked(Sharing.isAvailableAsync).mockResolvedValue(true);

  await generateAndShareBillPdf({ bill, customer, settings, productNames: {} });

  const [options] = jest.mocked(Print.printToFileAsync).mock.calls[0];
  expect(options?.base64).toBe(true);
  expect(options?.html).toContain(customer.name);
  expect(options?.html).toContain(settings.shopName);
  expect(options?.html).toContain('upi%3A%2F%2Fpay');
  expect(File).toHaveBeenCalledWith(Paths.cache, 'invoice.pdf');
  expect(write).toHaveBeenCalledWith(base64, { encoding: 'base64' });
  expect(Sharing.shareAsync).toHaveBeenCalledWith(shareUri, expect.objectContaining({ mimeType: 'application/pdf' }));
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

test('opens a customer chat with no prefilled message and falls back to the web link', async () => {
  const openURL = jest.mocked(Linking.openURL);
  openURL.mockClear().mockRejectedValueOnce(new Error('WhatsApp unavailable')).mockResolvedValueOnce(true);

  await openWhatsAppChat('098765 43210');

  expect(openURL.mock.calls).toEqual([
    ['whatsapp://send?phone=919876543210'],
    ['https://wa.me/919876543210'],
  ]);
});
