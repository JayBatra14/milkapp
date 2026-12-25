import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { formatDate, today } from '../domain/dates';
import { customerBalance } from '../domain/billing';
import { orderTotalPaise, summarizeCustomerMonth } from '../domain/deliveries';
import { formatINR } from '../domain/money';
import { Bill, CustomerEntryKind, Order, Payment } from '../domain/types';
import { useBillsByCustomer } from '../hooks/useBills';
import { useCustomer } from '../hooks/useCustomers';
import { useOrdersByCustomer, useOrdersByDate } from '../hooks/useOrders';
import { customerEntriesEnabled, usePaymentsByCustomer } from '../hooks/usePayments';
import { useProducts } from '../hooks/useProducts';
import { useTranslation } from '../i18n';
import { IconButton } from './ActionIcon';
import { CustomerMapButton } from './CustomerMapButton';
import { CustomerEntrySheet } from './CustomerEntrySheet';

type HistoryEntry = Bill | Order | Payment;

const quantity = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 6 });
const entryActions: CustomerEntryKind[] = ['previous_due', 'advance', 'payment'];

export function CustomerDetail({ customerId, profileDetails, children, onOpenBill, callCustomer }: {
  customerId: string;
  profileDetails?: ReactNode;
  children?: ReactNode;
  onOpenBill?: (billId: string) => void;
  callCustomer?: () => void;
}) {
  const { t, language, text } = useTranslation();
  const date = today();
  const customerQuery = useCustomer(customerId);
  const todayQuery = useOrdersByDate(date);
  const ordersQuery = useOrdersByCustomer(customerId);
  const billsQuery = useBillsByCustomer(customerId);
  const paymentsQuery = usePaymentsByCustomer(customerId);
  const productsQuery = useProducts();
  const [openHistory, setOpenHistory] = useState<'bills' | 'deliveries' | 'payments' | null>(null);
  const [openEntry, setOpenEntry] = useState<CustomerEntryKind>();

  const queries = [customerQuery, todayQuery, ordersQuery, billsQuery, paymentsQuery, productsQuery];
  const customer = customerQuery.data;
  const balance = customerBalance({
    openingBalancePaise: customer?.openingBalancePaise ?? 0,
    bills: billsQuery.data ?? [],
    payments: paymentsQuery.data ?? [],
  });
  const balanceStatus = balance > 0 ? 'customer_balance_due' : balance < 0 ? 'customer_balance_credit' : 'customer_balance_clear';
  const balanceTone = balance > 0 ? styles.balanceDue : balance < 0 ? styles.balanceCredit : undefined;
  const loading = queries.some((query) => query.isLoading);
  const failed = queries.some((query) => query.isError && query.data === undefined);

  function refresh() {
    void Promise.all(queries.map((query) => query.refetch()));
  }

  const products = productsQuery.data ?? [];
  const productMap = new Map(products.map((product) => [product.id, product]));
  const summary = summarizeCustomerMonth(ordersQuery.data ?? [], products, date);
  const todayOrders = (todayQuery.data ?? [])
    .filter((order) => order.customerId === customerId)
    .sort((a, b) => Number(a.shift === 'evening') - Number(b.shift === 'evening'));
  const histories = {
    payments: {
      title: t(customerEntriesEnabled ? 'customer_account_history' : 'payment_history'),
      action: t(customerEntriesEnabled ? 'view_account_history' : 'view_all_payments'),
      empty: t(customerEntriesEnabled ? 'no_customer_entries' : 'no_customer_payments'),
      records: [...(paymentsQuery.data ?? [])].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
    },
    bills: {
      title: t('bill_history'),
      action: t('view_all_bills'),
      empty: t('no_customer_bills'),
      records: [...(billsQuery.data ?? [])].sort((a, b) => b.periodEnd.localeCompare(a.periodEnd) || b.createdAt.localeCompare(a.createdAt)),
    },
    deliveries: {
      title: t('recent_deliveries'),
      action: t('view_all_deliveries'),
      empty: t('no_customer_deliveries'),
      records: [...(ordersQuery.data ?? [])]
        .sort((a, b) => b.date.localeCompare(a.date) || Number(b.shift === 'evening') - Number(a.shift === 'evening') || b.createdAt.localeCompare(a.createdAt)),
    },
  };

  function renderHistoryEntry(entry: HistoryEntry) {
    if ('periodStart' in entry) {
      return (
        <View style={styles.record}>
          <Text style={styles.strong}>{formatDate(entry.periodStart)} – {formatDate(entry.periodEnd)}</Text>
          <Text style={styles.secondary}>{t(`bill_status_${entry.status}`)}</Text>
          <AmountRow label={t('bill_subtotal')} value={entry.subtotalPaise} />
          <AmountRow label={t('bill_opening')} value={entry.openingBalancePaise} />
          <AmountRow label={t('bill_payments')} value={entry.paymentsDuringPeriodPaise} />
          <AmountRow label={t('bill_total')} value={entry.totalDuePaise} />
          {onOpenBill && (
            <Pressable accessibilityRole="button" style={styles.link} onPress={() => {
              setOpenHistory(null);
              onOpenBill(entry.id);
            }}>
              <Text style={styles.linkText}>{t('view_bill')} ›</Text>
            </Pressable>
          )}
        </View>
      );
    }
    if ('mode' in entry) {
      return (
        <View style={styles.record}>
          <View style={styles.row}>
            <Text style={[styles.strong, styles.grow]}>{t(`entry_${entry.kind ?? 'payment'}`)}</Text>
            <Text style={styles.strong}>{formatINR(entry.amountPaise)}</Text>
          </View>
          <Text style={styles.secondary}>{formatDate(entry.date)} · {t(`payment_${entry.mode}`)}</Text>
          {entry.note ? <Text style={styles.secondary}>{entry.note}</Text> : null}
        </View>
      );
    }
    return renderOrder(entry, true);
  }

  function renderOrder(order: Order, showDate: boolean) {
    return (
      <View style={styles.record}>
        <View style={styles.row}>
          <Text style={[styles.strong, styles.grow]}>
            {showDate ? `${formatDate(order.date)} · ` : ''}{t(`shift_${order.shift}`)}
          </Text>
          <Text style={[styles.badge, order.status === 'delivered' && styles.activeBadge]}>{t(`status_${order.status}`)}</Text>
        </View>
        {order.items.map((item, index) => {
          const product = productMap.get(item.productId);
          const name = language === 'hi' ? product?.nameHi : product?.nameEn;
          return (
            <View key={`${item.productId}-${index}`} style={styles.row}>
              <Text style={[styles.secondary, styles.grow]}>{name ?? item.productId}</Text>
              <Text style={styles.secondary}>
                {quantity.format(item.quantity)}{product ? ` ${t(`unit_${product.unit}`)}` : ''}
              </Text>
            </View>
          );
        })}
        <AmountRow label={t('order_amount')} value={orderTotalPaise(order.items)} />
      </View>
    );
  }

  function renderHistorySection(type: keyof typeof histories, limit: number) {
    const history = histories[type];
    const recent = type === 'deliveries'
      ? histories.deliveries.records.filter((order) => order.status !== 'pending' && order.date <= date)
      : history.records;
    return (
      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.heading}>{history.title}</Text>
        {recent.length === 0 && <Text style={styles.secondary}>{history.empty}</Text>}
        {recent.slice(0, limit).map((entry) => <View key={entry.id}>{renderHistoryEntry(entry)}</View>)}
        <Pressable accessibilityRole="button" style={styles.link} onPress={() => setOpenHistory(type)}>
          <Text style={styles.linkText}>{history.action} ›</Text>
        </Pressable>
      </View>
    );
  }

  const history = openHistory ? histories[openHistory] : null;

  return (
    <SafeAreaView style={styles.screen}>
      <Header title={t('customers_title')} back={t('back')} onBack={() => router.back()}>
        {customer && <CustomerMapButton customer={customer} />}
        {callCustomer && <IconButton name="phone" label={t('call_customer')} onPress={callCustomer} />}
      </Header>
      {loading ? (
        <ActivityIndicator style={styles.message} color="#2563EB" size="large" />
      ) : failed ? (
        <Pressable accessibilityRole="button" style={styles.message} onPress={refresh}>
          <Text style={styles.linkText}>{t('error')} · {t('retry')}</Text>
        </Pressable>
      ) : !customer ? (
        <Text style={[styles.message, styles.secondary]}>{t('customer_missing')}</Text>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl refreshing={queries.some((query) => query.isRefetching)} onRefresh={refresh} />}
        >
          <View style={styles.card}>
            <View style={styles.row}>
              <Text accessibilityRole="header" style={[styles.name, styles.grow]}>{text(customer.name)}</Text>
              <Text style={[styles.badge, customer.status === 'active' && styles.activeBadge]}>{t(`customer_${customer.status}`)}</Text>
            </View>
            <Text style={styles.secondary}>{text(customer.address)}{customer.landmark ? ` · ${text(customer.landmark)}` : ''}</Text>
            <Text style={styles.strong}>{t('customer_phone')} · {customer.phone}</Text>
            <View style={styles.section}>
              <View style={[styles.row, styles.balance]} accessibilityLiveRegion="polite">
                <View style={styles.grow}>
                  <Text style={styles.secondary}>{t('current_balance')}</Text>
                  <Text style={[styles.strong, balanceTone]}>{t(balanceStatus)}</Text>
                </View>
                <Text style={[styles.balanceValue, balanceTone]}>{formatINR(Math.abs(balance))}</Text>
              </View>
              {customerEntriesEnabled && (
                <View style={styles.entryActions}>
                  {entryActions.map((kind) => (
                    <Pressable key={kind} accessibilityRole="button" style={[styles.entryButton, kind === 'payment' && styles.primaryEntry]}
                      onPress={() => setOpenEntry(kind)}>
                      <Text style={kind === 'payment' ? styles.primaryEntryText : styles.linkText}>{t(`add_entry_${kind}`)}</Text>
                    </Pressable>
                  ))}
                </View>
              )}
            </View>
            {profileDetails}
            <View style={styles.section}>
              <Text accessibilityRole="header" style={styles.heading}>{t('monthly_cycle')}</Text>
              <Text style={styles.secondary}>{formatDate(summary.start)} – {formatDate(summary.end)}</Text>
            </View>
            <View style={styles.section}>
              <Text accessibilityRole="header" style={styles.heading}>{t('products_today')}</Text>
              {todayOrders.length === 0 && <Text style={styles.secondary}>{t('nothing_scheduled_today')}</Text>}
              {todayOrders.map((order) => <View key={order.id}>{renderOrder(order, false)}</View>)}
            </View>
            {renderHistorySection('payments', 3)}
          </View>

          <View style={styles.summary}>
            <Text accessibilityRole="header" style={styles.heading}>{t('month_summary')}</Text>
            <View style={styles.metrics}>
              <Metric label={t('status_delivered')} value={quantity.format(summary.deliveredCount)} />
              <Metric label={t('total_litres')} value={quantity.format(summary.litres)} />
              <Metric label={t('total_amount')} value={formatINR(summary.deliveredTotalPaise)} />
            </View>
          </View>

          <View style={styles.card}>{renderHistorySection('bills', 1)}</View>
          <View style={styles.card}>{renderHistorySection('deliveries', 3)}</View>
          {children}
        </ScrollView>
      )}

      {customer && openEntry && <CustomerEntrySheet customer={customer} kind={openEntry} onClose={() => setOpenEntry(undefined)} />}

      {history && (
        <Modal visible animationType="slide" onRequestClose={() => setOpenHistory(null)}>
          <SafeAreaView style={styles.screen}>
            <Header title={openHistory === 'deliveries' ? t('delivery_history') : history.title} back={t('back')} onBack={() => setOpenHistory(null)} />
            <FlatList<HistoryEntry>
              data={history.records}
              keyExtractor={(entry) => entry.id}
              renderItem={({ item }) => renderHistoryEntry(item)}
              contentContainerStyle={styles.historyList}
              ListHeaderComponent={<Text accessibilityRole="header" style={styles.heading}>{text(customer?.name)}</Text>}
              ListEmptyComponent={<Text style={styles.secondary}>{history.empty}</Text>}
            />
          </SafeAreaView>
        </Modal>
      )}
    </SafeAreaView>
  );
}

function Header({ title, back, onBack, children }: { title: string; back: string; onBack: () => void; children?: ReactNode }) {
  return (
    <View style={styles.header}>
      <Pressable accessibilityRole="button" onPress={onBack} style={styles.link}>
        <Text style={styles.linkText}>‹ {back}</Text>
      </Pressable>
      <Text accessibilityRole="header" style={[styles.heading, styles.grow]}>{title}</Text>
      {children}
    </View>
  );
}

function AmountRow({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.row}>
      <Text style={[styles.secondary, styles.grow]}>{label}</Text>
      <Text style={styles.strong}>{formatINR(value)}</Text>
    </View>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.secondary}>{label}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit style={styles.metricValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  balance: { padding: 10, borderRadius: 8, backgroundColor: '#F8FAFC' },
  balanceValue: { color: '#334155', fontSize: 17, fontWeight: '800', textAlign: 'right', flexShrink: 1 },
  balanceDue: { color: '#B91C1C' },
  balanceCredit: { color: '#047857' },
  entryActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  entryButton: { flexGrow: 1, minHeight: 44, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 8, borderRadius: 8, backgroundColor: '#EFF6FF' },
  primaryEntry: { backgroundColor: '#1D4ED8' },
  primaryEntryText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  screen: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: '#fff', paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  content: { padding: 16, gap: 16 },
  card: { padding: 14, gap: 9, backgroundColor: '#fff', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 12 },
  historyList: { padding: 16, gap: 12 },
  name: { color: '#0F172A', fontSize: 22, fontWeight: '800' },
  heading: { color: '#0F172A', fontSize: 16, fontWeight: '800' },
  strong: { color: '#0F172A', fontSize: 14, fontWeight: '700' },
  secondary: { color: '#475569', fontSize: 13 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  grow: { flex: 1 },
  badge: { color: '#475569', backgroundColor: '#F1F5F9', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 12, fontSize: 12, fontWeight: '700' },
  activeBadge: { color: '#065F46', backgroundColor: '#D1FAE5' },
  section: { gap: 8 },
  record: { padding: 10, gap: 6, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8 },
  link: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  linkText: { color: '#1D4ED8', fontWeight: '700' },
  summary: { gap: 8 },
  metrics: { flexDirection: 'row', gap: 8 },
  metric: { flex: 1, padding: 9, gap: 5, borderWidth: 1, borderColor: '#BFDBFE', borderRadius: 10, backgroundColor: '#EFF6FF' },
  metricValue: { color: '#1E3A8A', fontSize: 18, fontWeight: '800' },
  message: { margin: 20, alignItems: 'center', textAlign: 'center' },
});
