import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Linking from 'expo-linking';
import { IconButton } from '../../../src/components/ActionIcon';
import { useAgents } from '../../../src/hooks/useAgents';
import { useBill } from '../../../src/hooks/useBills';
import { useCustomer } from '../../../src/hooks/useCustomers';
import { useProducts } from '../../../src/hooks/useProducts';
import { useSettings } from '../../../src/hooks/useSettings';
import { useShareInvoice } from '../../../src/hooks/useShareInvoice';
import { useTranslation } from '../../../src/i18n';
import { buildInvoice, type Invoice } from '../../../src/utils/invoice';

export default function BillDetailScreen() {
  const { t, language, text } = useTranslation();
  const { billId = '' } = useLocalSearchParams<{ billId: string }>();
  const bill = useBill(billId);
  const customer = useCustomer(bill.data?.customerId ?? '');
  const settings = useSettings();
  const products = useProducts();
  const agents = useAgents();
  const agent = agents.data?.find((entry) => entry.id === customer.data?.agentId);
  const { share, sharingBillId } = useShareInvoice();
  const queries = [bill, customer, settings, products];
  const invoice = bill.data && customer.data && settings.data && products.data ? buildInvoice({
    bill: bill.data,
    customer: customer.data,
    settings: settings.data,
    products: products.data,
    language,
    agentName: text(agent?.name, agent?.nameHi) || undefined,
  }) : undefined;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.toolbar}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('back')} style={styles.back}
          onPress={() => router.canGoBack() ? router.back() : router.replace('/(owner)/billing')}>
          <Text style={styles.backText}>‹</Text>
        </Pressable>
        <Text accessibilityRole="header" style={[styles.title, styles.grow]}>{t('view_bill')}</Text>
        {!!sharingBillId && <ActivityIndicator color="#145C62" />}
        <IconButton name="whatsapp" tone="whatsapp" label={t('invoice_share_whatsapp')}
          disabled={!invoice || !!sharingBillId} onPress={() => { if (invoice) void share(invoice); }} />
      </View>
      {invoice ? <InvoicePreview invoice={invoice} /> : queries.some((query) => query.isLoading) ? (
        <ActivityIndicator style={styles.message} size="large" color="#145C62" />
      ) : queries.some((query) => query.isError) ? (
        <Pressable accessibilityRole="button" style={styles.message}
          onPress={() => void Promise.all(queries.filter((query) => query.isError).map((query) => query.refetch()))}>
          <Text style={styles.meta}>{t('error')} · {t('retry')}</Text>
        </Pressable>
      ) : <Text style={styles.message}>{t('empty_state')}</Text>}
    </SafeAreaView>
  );
}

function InvoicePreview({ invoice }: { invoice: Invoice }) {
  const { width, fontScale } = useWindowDimensions();
  const { copy } = invoice;
  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <View style={styles.paper}>
        <View style={styles.invoiceHeader}>
          <View style={styles.grow}>
            <Text style={styles.eyebrow}>{copy.invoice_title}</Text>
            <Text style={styles.shop}>{invoice.shop}</Text>
            {!!invoice.shopContact && <Text style={styles.meta}>{invoice.shopContact}</Text>}
          </View>
          {!!invoice.qrUrl && (
            <Pressable accessibilityRole="link" accessibilityLabel={copy.invoice_pay_upi} style={styles.qrBlock}
              onPress={() => void Linking.openURL(invoice.upiUri).catch(() => undefined)}>
              <Image source={{ uri: invoice.qrUrl }} style={styles.qr} />
              <Text style={styles.payLabel}>{invoice.upiId}</Text>
            </Pressable>
          )}
        </View>
        <View style={styles.customerBlock}>
          <Text style={styles.title}>{invoice.customer}</Text>
          {!!invoice.customerContact && <Text style={styles.meta}>{invoice.customerContact}</Text>}
          {!!invoice.agentName && <Text style={styles.meta}>{copy.customer_agent} · {invoice.agentName}</Text>}
          <Text style={styles.name}>{invoice.period}</Text>
          <Text style={styles.meta}>{invoice.periodDates}</Text>
          <Text style={styles.meta}>{copy.invoice_reference} · {invoice.billId}</Text>
          {!!invoice.issuedDate && <Text style={styles.meta}>{copy.invoice_date} · {invoice.issuedDate}</Text>}
        </View>

        {invoice.sections.map((section) => {
          const split = width / fontScale >= (section.columns.length === 4 ? 560 : 440) && section.rows.length > 1;
          const middle = Math.ceil(section.rows.length / 2);
          return (
            <View key={section.id} style={styles.section}>
              <View style={styles.sectionTitle}>
                <Text accessibilityRole="header" style={styles.name}>{section.name}</Text>
                <Text style={styles.meta}>{section.rate}</Text>
              </View>
              <View style={styles.tables}>
                <InvoiceTable columns={section.columns} rows={split ? section.rows.slice(0, middle) : section.rows} />
                {split && <InvoiceTable columns={section.columns} rows={section.rows.slice(middle)} />}
              </View>
              <View style={styles.productTotal}>
                <Text style={[styles.name, styles.grow]}>{copy.invoice_product_total} · {section.totalQuantity}</Text>
                <Text style={styles.name}>{section.totalAmount}</Text>
              </View>
            </View>
          );
        })}
        {!invoice.sections.length && <Text style={styles.meta}>{copy.invoice_no_deliveries}</Text>}

        <View style={styles.summary}>
          <Text accessibilityRole="header" style={styles.title}>{copy.invoice_summary}</Text>
          {invoice.totals.map(([label, value]) => (
            <View key={label} style={styles.summaryRow}>
              <Text style={[styles.meta, styles.grow]}>{label}</Text>
              <Text style={styles.summaryValue}>{value}</Text>
            </View>
          ))}
          <View style={[styles.summaryRow, styles.balance]}>
            <Text style={[styles.name, styles.grow]}>{invoice.balanceLabel}</Text>
            <Text style={styles.name}>{invoice.balance}</Text>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

function InvoiceTable({ columns, rows }: Pick<Invoice['sections'][number], 'columns' | 'rows'>) {
  return (
    <View style={styles.table}>
      <View style={[styles.tableRow, styles.tableHeading]}>
        {columns.map((column, index) => (
          <Text key={column} style={[styles.cell, styles.tableLabel, index === 0 && styles.dayCell, index === columns.length - 1 && styles.amountCell]}>{column}</Text>
        ))}
      </View>
      {rows.map((row, rowIndex) => (
        <View key={row.date} style={[styles.tableRow, rowIndex % 2 === 1 && styles.striped]}>
          {row.cells.map((cell, index) => (
            <Text key={index} style={[styles.cell, index === 0 && styles.dayCell, index === row.cells.length - 1 && styles.amountCell]}>{cell}</Text>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F1F5F6' },
  grow: { flex: 1, minWidth: 0 },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, backgroundColor: '#fff', borderBottomWidth: 1, borderColor: '#D7E4E6' },
  back: { width: 44, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  backText: { fontSize: 28, color: '#145C62' },
  title: { color: '#182B3B', fontSize: 17, fontWeight: '800' },
  message: { margin: 20, alignSelf: 'center' },
  scroll: { padding: 12 },
  paper: { width: '100%', maxWidth: 820, alignSelf: 'center', padding: 14, gap: 16, borderRadius: 10, backgroundColor: '#fff', borderTopWidth: 4, borderTopColor: '#145C62' },
  invoiceHeader: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', paddingBottom: 10, borderBottomWidth: 1, borderColor: '#D7E4E6' },
  eyebrow: { fontSize: 12, color: '#39717A', fontWeight: '700' },
  shop: { fontSize: 22, color: '#124F55', fontWeight: '800', marginBottom: 4 },
  meta: { fontSize: 12, color: '#435C69' },
  qrBlock: { width: 88, alignItems: 'center' },
  qr: { width: 76, height: 76 },
  payLabel: { color: '#145C62', fontSize: 11, textAlign: 'center' },
  customerBlock: { gap: 3 },
  name: { color: '#124F55', fontSize: 14, fontWeight: '700' },
  section: { gap: 4 },
  sectionTitle: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  tables: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  table: { flex: 1, minWidth: 0, borderWidth: 1, borderColor: '#AABEC3' },
  tableRow: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth, borderColor: '#AABEC3' },
  tableHeading: { backgroundColor: '#E4EFEF' },
  tableLabel: { fontWeight: '700', color: '#124F55' },
  striped: { backgroundColor: '#F6F9FA' },
  cell: { flex: 1, minWidth: 0, textAlign: 'center', paddingHorizontal: 4, paddingVertical: 4, fontSize: 12, color: '#182B3B', fontVariant: ['tabular-nums'] },
  dayCell: { flex: 0.65 },
  amountCell: { flex: 1.35, textAlign: 'right' },
  productTotal: { flexDirection: 'row', gap: 8, padding: 6, backgroundColor: '#E4EFEF' },
  summary: { gap: 5 },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'space-between' },
  summaryValue: { flexShrink: 1, textAlign: 'right', color: '#182B3B', fontWeight: '600' },
  balance: { padding: 8, marginTop: 4, backgroundColor: '#E4EFEF', borderTopWidth: 2, borderColor: '#145C62' },
});
