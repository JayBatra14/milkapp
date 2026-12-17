import { useRef, useState } from 'react';
import { Alert } from 'react-native';
import type { Invoice } from '../utils/invoice';
import { generateAndShareBillPdf } from '../utils/pdf';

export function useShareInvoice() {
  const sharing = useRef(false);
  const [sharingBillId, setSharingBillId] = useState<string>();

  async function share(invoice: Invoice) {
    if (sharing.current) return;
    sharing.current = true;
    setSharingBillId(invoice.billId);
    try {
      await generateAndShareBillPdf(invoice, invoice.copy.invoice_select_whatsapp);
    } catch (error) {
      Alert.alert(invoice.copy.error, error instanceof Error ? error.message : invoice.copy.invoice_pdf_failed);
    } finally {
      sharing.current = false;
      setSharingBillId(undefined);
    }
  }

  return { share, sharingBillId };
}
