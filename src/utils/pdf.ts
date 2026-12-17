import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import type { Invoice } from './invoice';
import { renderInvoiceHtml } from './invoiceHtml';

export async function generateAndShareBillPdf(invoice: Invoice, dialogTitle: string): Promise<void> {
  await sharePdfDocument(renderInvoiceHtml(invoice), dialogTitle, invoice.copy);
}

export async function sharePdfDocument(html: string, dialogTitle: string, copy: Pick<Invoice['copy'], 'invoice_sharing_unavailable' | 'invoice_pdf_failed'>): Promise<void> {
  if (Platform.OS === 'web' || !(await Sharing.isAvailableAsync())) {
    throw new Error(copy.invoice_sharing_unavailable);
  }
  const needsScopedFile = Platform.OS === 'android';
  const { uri, base64 } = await Print.printToFileAsync({
    html,
    width: 595,
    height: 842,
    base64: needsScopedFile,
  });
  let shareUri = uri;
  if (needsScopedFile) {
    if (!base64) throw new Error(copy.invoice_pdf_failed);

    // Copy the Expo Print file into this project's cache for sharing in Expo Go.
    const file = new File(Paths.cache, uri.slice(uri.lastIndexOf('/') + 1));
    await file.write(base64, { encoding: 'base64' });
    shareUri = file.uri;
  }

  await Sharing.shareAsync(shareUri, {
    UTI: 'com.adobe.pdf',
    mimeType: 'application/pdf',
    dialogTitle,
  });
}
