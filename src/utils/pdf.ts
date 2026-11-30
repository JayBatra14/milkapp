import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { Bill, Customer, ShopSettings } from '../domain/types';
import { formatINR } from '../domain/money';
import { formatDate } from '../domain/dates';

export interface BillPdfProps {
  bill: Bill;
  customer: Customer;
  settings: ShopSettings;
  productNames: Record<string, string>;
}

export async function generateAndShareBillPdf({
  bill,
  customer,
  settings,
  productNames,
}: BillPdfProps): Promise<void> {
  const upiQrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(
    `upi://pay?pa=${settings.upiId}&pn=${encodeURIComponent(settings.shopName)}&am=${(bill.totalDuePaise / 100).toFixed(2)}&cu=INR`,
  )}`;

  const itemsHtml = bill.items
    .map(
      (item) => `
    <tr>
      <td style="padding: 8px; border-bottom: 1px solid #E5E7EB;">${formatDate(item.date)}</td>
      <td style="padding: 8px; border-bottom: 1px solid #E5E7EB; text-transform: capitalize;">${item.shift}</td>
      <td style="padding: 8px; border-bottom: 1px solid #E5E7EB;">${productNames[item.productId] ?? item.productId}</td>
      <td style="padding: 8px; border-bottom: 1px solid #E5E7EB; text-align: right;">${item.quantity}</td>
      <td style="padding: 8px; border-bottom: 1px solid #E5E7EB; text-align: right;">${formatINR(item.unitPricePaise)}</td>
      <td style="padding: 8px; border-bottom: 1px solid #E5E7EB; text-align: right; font-weight: 600;">${formatINR(item.lineTotalPaise)}</td>
    </tr>
  `,
    )
    .join('');

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Dairy Bill - ${bill.id}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #111827; padding: 24px; margin: 0; }
    .header { border-bottom: 2px solid #2563EB; padding-bottom: 16px; margin-bottom: 20px; display: flex; justify-content: space-between; }
    .shop-title { font-size: 24px; font-weight: bold; color: #1E3A8A; }
    .shop-meta { font-size: 13px; color: #4B5563; margin-top: 4px; }
    .invoice-title { font-size: 20px; font-weight: bold; text-align: right; color: #2563EB; }
    .customer-box { background: #F3F4F6; padding: 12px 16px; border-radius: 8px; margin-bottom: 20px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 13px; }
    th { background: #E5E7EB; padding: 8px; text-align: left; font-weight: 600; }
    .totals { width: 300px; margin-left: auto; margin-bottom: 24px; font-size: 14px; }
    .totals-row { display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid #E5E7EB; }
    .totals-total { font-weight: bold; font-size: 16px; color: #1E3A8A; border-top: 2px solid #2563EB; border-bottom: none; padding-top: 8px; }
    .upi-section { display: flex; align-items: center; gap: 20px; background: #EFF6FF; border: 1px solid #BFDBFE; padding: 16px; border-radius: 8px; }
    .upi-text { font-size: 13px; color: #1E40AF; }
    .upi-id { font-weight: bold; font-size: 14px; margin-top: 4px; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="shop-title">🥛 ${settings.shopName}</div>
      <div class="shop-meta">${settings.address}</div>
      <div class="shop-meta">Phone: ${settings.phone} | UPI: ${settings.upiId}</div>
    </div>
    <div>
      <div class="invoice-title">BILL / INVOICE</div>
      <div class="shop-meta" style="text-align: right;">Bill #: ${bill.id}</div>
      <div class="shop-meta" style="text-align: right;">Period: ${formatDate(bill.periodStart)} - ${formatDate(bill.periodEnd)}</div>
    </div>
  </div>

  <div class="customer-box">
    <strong>Billed To:</strong> ${customer.name}<br>
    <strong>Phone:</strong> ${customer.phone}<br>
    <strong>Address:</strong> ${customer.address}${customer.landmark ? ` (${customer.landmark})` : ''}
  </div>

  <table>
    <thead>
      <tr>
        <th>Date</th>
        <th>Shift</th>
        <th>Product</th>
        <th style="text-align: right;">Qty</th>
        <th style="text-align: right;">Rate</th>
        <th style="text-align: right;">Total</th>
      </tr>
    </thead>
    <tbody>
      ${itemsHtml}
    </tbody>
  </table>

  <div class="totals">
    <div class="totals-row">
      <span>Subtotal (Current Period):</span>
      <span>${formatINR(bill.subtotalPaise)}</span>
    </div>
    <div class="totals-row">
      <span>Previous Balance:</span>
      <span>${formatINR(bill.openingBalancePaise)}</span>
    </div>
    <div class="totals-row">
      <span>Payments Received:</span>
      <span style="color: #059669;">- ${formatINR(bill.paymentsDuringPeriodPaise)}</span>
    </div>
    <div class="totals-row totals-total">
      <span>Total Amount Due:</span>
      <span>${formatINR(bill.totalDuePaise)}</span>
    </div>
  </div>

  <div class="upi-section">
    <img src="${upiQrUrl}" width="110" height="110" style="border-radius: 4px;" alt="UPI QR" />
    <div class="upi-text">
      <strong>Pay via UPI:</strong>
      <div class="upi-id">${settings.upiId}</div>
      <div style="margin-top: 4px; font-size: 12px; color: #4B5563;">Scan this QR code with GPay, PhonePe, Paytm or any UPI app to pay directly.</div>
    </div>
  </div>
</body>
</html>
  `;

  const needsScopedFile = Platform.OS === 'android';
  const { uri, base64 } = await Print.printToFileAsync({ html, base64: needsScopedFile });
  if (await Sharing.isAvailableAsync()) {
    let shareUri = uri;
    if (needsScopedFile) {
      if (!base64) {
        throw new Error('The bill PDF could not be generated. Please try again.');
      }

      // Expo Print uses the host app's cache on Android. Expo Go sharing requires the project's cache.
      const filename = uri.slice(uri.lastIndexOf('/') + 1);
      const file = new File(Paths.cache, filename);
      await file.write(base64, { encoding: 'base64' });
      shareUri = file.uri;
    }

    await Sharing.shareAsync(shareUri, {
      UTI: 'com.adobe.pdf',
      mimeType: 'application/pdf',
      dialogTitle: 'Share bill PDF',
    });
  } else {
    await Print.printAsync({ uri });
  }
}
