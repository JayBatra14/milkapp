import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { IconButton } from '../../../src/components/ActionIcon';
import { SupplierForm, SupplierTransactionForm } from '../../../src/components/SupplierForms';
import { formatDate, formatMonthYear, nextMonthStart, prevMonthStart, startOfMonth, today } from '../../../src/domain/dates';
import { formatINR } from '../../../src/domain/money';
import { supplierCycle, type SupplierTransaction } from '../../../src/domain/suppliers';
import { useProducts } from '../../../src/hooks/useProducts';
import { suppliersEnabled, useSupplierChange, useSuppliers } from '../../../src/hooks/useSuppliers';
import { useTranslation } from '../../../src/i18n';

type Form = { kind: 'supplier' } | { kind: 'purchase' | 'payment'; transaction?: SupplierTransaction };

export default function OwnerSuppliersScreen() {
  const { t, language } = useTranslation();
  const ledger = useSuppliers();
  const catalog = useProducts();
  const change = useSupplierChange();
  const [selectedId, setSelected] = useState<string>();
  const [showArchived, setShowArchived] = useState(false);
  const [month, setMonth] = useState(() => startOfMonth(today()));
  const [form, setForm] = useState<Form>();
  const currentMonth = startOfMonth(today());
  const suppliers = ledger.data?.suppliers ?? [];
  const supplier = suppliers.find(({ id }) => id === selectedId);
  const transactions = ledger.data?.transactions ?? [];
  const products = catalog.data ?? [];
  const productMap = new Map(products.map((product) => [product.id, product]));
  const quantityFormat = new Intl.NumberFormat(language === 'hi' ? 'hi-IN' : 'en-IN', { maximumFractionDigits: 6 });

  useFocusEffect(useCallback(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!selectedId) return false;
      setSelected(undefined);
      return true;
    });
    return () => subscription.remove();
  }, [selectedId]));

  function back() {
    if (selectedId) setSelected(undefined);
    else if (router.canGoBack()) router.back();
    else router.replace('/(owner)/dashboard');
  }

  function productName(id: string) {
    const product = productMap.get(id);
    return (language === 'hi' ? product?.nameHi : product?.nameEn) ?? id;
  }

  function productUnit(id: string) {
    const product = productMap.get(id);
    return product ? t(`unit_${product.unit}`) : '';
  }

  function remove(transaction?: SupplierTransaction) {
    if (!supplier || change.isPending) return;
    Alert.alert(t(transaction ? 'supplier_delete_transaction' : 'supplier_delete'), t(transaction ?
      'supplier_delete_transaction_message' : 'supplier_delete_message'), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('delete'), style: 'destructive', onPress: () => {
        const action = transaction ? { action: 'deleteTransaction' as const, supplierId: supplier.id, id: transaction.id } :
          { action: 'archiveSupplier' as const, id: supplier.id };
        change.mutate(action, { onError: (error) => Alert.alert(t('error'), error.message) });
      } },
    ]);
  }

  const supplierTransactions = transactions.filter((entry) => entry.supplierId === selectedId);
  const cycle = supplierCycle(supplierTransactions, month);
  const monthTransactions = supplierTransactions.filter(({ date }) => date >= cycle.start && date <= cycle.end)
    .sort((a, b) => b.date.localeCompare(a.date));
  const busy = change.isPending || !catalog.data;

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('back')} style={styles.arrowButton} onPress={back}>
          <Text style={styles.arrow}>‹</Text>
        </Pressable>
        <Text accessibilityRole="header" numberOfLines={1} style={[styles.title, styles.grow]}>
          {supplier?.name ?? t('suppliers_title')}
        </Text>
        {supplier && !supplier.archived && <>
          <IconButton name="edit" label={t('edit_supplier')} disabled={busy} onPress={() => setForm({ kind: 'supplier' })} />
          <IconButton name="delete" label={t('supplier_delete')} disabled={change.isPending} tone="danger" onPress={() => remove()} />
        </>}
        {!supplier && suppliersEnabled && !!ledger.data &&
          <IconButton name="add" label={t('add_supplier')} caption={t('add_supplier')} prominent disabled={busy}
            onPress={() => setForm({ kind: 'supplier' })} />}
      </View>
      <ScrollView key={supplier?.id ?? 'list'} contentContainerStyle={styles.content}>
        {!suppliersEnabled ? <Text style={styles.muted}>{t('supplier_ledger_unavailable')}</Text> :
          (ledger.isError && !ledger.data) || (catalog.isError && !catalog.data) ? (
            <Pressable accessibilityRole="button" onPress={() => { void ledger.refetch(); void catalog.refetch(); }}>
              <Text style={styles.link}>{t('error')} · {t('retry')}</Text>
            </Pressable>
          ) : !ledger.data || !catalog.data ? <ActivityIndicator color="#2563EB" /> : supplier ? (
            <>
              <View style={styles.card}>
                <Text style={styles.muted}>{t('supplier_code')} · {supplier.code}{supplier.archived ? ` · ${t('supplier_archived')}` : ''}</Text>
                {!!supplier.phone && <Text style={styles.body}>{supplier.phone}</Text>}
                {!!supplier.address && <Text style={styles.body}>{supplier.address}</Text>}
                {!!supplier.note && <Text style={styles.muted}>{supplier.note}</Text>}
                <Text accessibilityRole="header" style={styles.heading}>{t('supplier_products')}</Text>
                {supplier.rates.map((rate) => (
                  <View key={rate.productId} style={styles.line}>
                    <Text style={[styles.body, styles.grow]}>{productName(rate.productId)}</Text>
                    <Text style={[styles.muted, styles.numeric]}>
                      {rate.kind === 'fixed' ? `${formatINR(rate.unitPaise)} / ${productUnit(rate.productId) || t('quantity')}` :
                        `FAT ${formatINR(rate.fatPaise)}${rate.snfPaise === undefined ? '' : ` · SNF ${formatINR(rate.snfPaise)}`}`}
                    </Text>
                  </View>
                ))}
              </View>
              {!supplier.archived && (
                <View style={styles.actions}>
                  <Pressable accessibilityRole="button" onPress={() => setForm({ kind: 'purchase' })} style={[styles.action, styles.primary]}>
                    <Text style={styles.primaryText}>{t('add_supplier_purchase')}</Text>
                  </Pressable>
                  <Pressable accessibilityRole="button" onPress={() => setForm({ kind: 'payment' })} style={styles.action}>
                    <Text style={styles.link}>{t('pay_supplier')}</Text>
                  </Pressable>
                </View>
              )}
              <View style={styles.card}>
                <Text accessibilityRole="header" style={styles.heading}>{t('supplier_bill_cycle')}</Text>
                <View style={styles.row}>
                  <Pressable accessibilityRole="button" accessibilityLabel={t('previous_month')} style={styles.arrowButton}
                    onPress={() => setMonth(prevMonthStart(month))}><Text style={styles.arrow}>‹</Text></Pressable>
                  <Text style={styles.heading}>{formatMonthYear(month)}</Text>
                  <Pressable accessibilityRole="button" accessibilityLabel={t('next_month')} style={styles.arrowButton}
                    disabled={month >= currentMonth} onPress={() => setMonth(nextMonthStart(month))}>
                    <Text style={[styles.arrow, month >= currentMonth && styles.disabled]}>›</Text>
                  </Pressable>
                </View>
                <Balance label={t(cycle.openingPaise < 0 ? 'supplier_opening_credit' : 'supplier_opening')} value={Math.abs(cycle.openingPaise)} />
                <Balance label={t('supplier_purchases')} value={cycle.purchasesPaise} />
                <Balance label={t('supplier_payments_total')} value={cycle.paidPaise - cycle.advancesPaise} />
                <Balance label={t('supplier_advances_paid')} value={cycle.advancesPaise} />
                <Balance label={t('supplier_owed')} value={cycle.owedPaise} color="#B91C1C" />
                <Balance label={t('supplier_credit')} value={cycle.creditPaise} color="#047857" />
              </View>
              <Text accessibilityRole="header" style={styles.heading}>{t('supplier_transactions')}</Text>
              {!monthTransactions.length && <Text style={styles.muted}>{t('supplier_no_transactions')}</Text>}
              {monthTransactions.map((entry) => (
                <View key={entry.id} style={styles.card}>
                  <View style={styles.line}>
                    <Text style={[styles.heading, styles.grow]}>{entry.kind === 'purchase' ? productName(entry.productId) :
                      t(entry.kind === 'advance' ? 'supplier_advance' : 'supplier_payment')}</Text>
                    <Text style={styles.heading}>{formatINR(entry.amountPaise)}</Text>
                  </View>
                  <Text style={styles.muted}>{formatDate(entry.date)} · {entry.kind === 'purchase' ? (
                    `${quantityFormat.format(entry.quantity)} ${productUnit(entry.productId)} × ${formatINR(entry.unitPaise)}`
                  ) : t(`payment_${entry.mode}`)}</Text>
                  {entry.kind === 'purchase' && entry.rate.kind === 'fat_snf' &&
                    <Text style={styles.muted}>FAT {entry.fat}%{entry.snf === undefined ? '' : ` · SNF ${entry.snf}%`}</Text>}
                  {!!entry.note && <Text style={styles.body}>{entry.note}</Text>}
                  {!supplier.archived && <View style={styles.tools}>
                    <IconButton name="edit" label={t('edit_supplier_transaction')} disabled={change.isPending}
                      onPress={() => setForm({ kind: entry.kind === 'purchase' ? 'purchase' : 'payment', transaction: entry })} />
                    <IconButton name="delete" label={t('supplier_delete_transaction')} disabled={change.isPending}
                      tone="danger" onPress={() => remove(entry)} />
                  </View>}
                </View>
              ))}
            </>
          ) : (
            <>
              <View style={styles.actions}>
                {[false, true].map((option) => (
                  <Pressable key={String(option)} accessibilityRole="tab" accessibilityState={{ selected: showArchived === option }}
                    style={[styles.action, showArchived === option && styles.selected]} onPress={() => setShowArchived(option)}>
                    <Text style={styles.link}>{t(option ? 'supplier_archived' : 'supplier_active')}</Text>
                  </Pressable>
                ))}
              </View>
              {!suppliers.some((entry) => !!entry.archived === showArchived) && <Text style={styles.muted}>{t('supplier_empty')}</Text>}
              {suppliers.filter((entry) => !!entry.archived === showArchived).sort((a, b) => a.name.localeCompare(b.name)).map((entry) => {
                const balance = supplierCycle(transactions.filter(({ supplierId }) => supplierId === entry.id), currentMonth);
                return (
                  <Pressable key={entry.id} accessibilityRole="button" style={[styles.card, styles.row]}
                    onPress={() => { setSelected(entry.id); setMonth(currentMonth); }}>
                    <View style={styles.grow}>
                      <Text style={styles.heading}>{entry.name}</Text>
                      <Text style={styles.muted}>{entry.code}{entry.phone ? ` · ${entry.phone}` : ''}</Text>
                    </View>
                    <View style={styles.numeric}>
                      <Text style={styles.muted}>{t(balance.creditPaise ? 'supplier_credit' : 'supplier_owed')}</Text>
                      <Text style={[styles.heading, balance.owedPaise > 0 && styles.owed, balance.creditPaise > 0 && styles.credit]}>
                        {formatINR(balance.creditPaise || balance.owedPaise)}
                      </Text>
                    </View>
                    <Text style={styles.arrow}>›</Text>
                  </Pressable>
                );
              })}
            </>
          )}
        </ScrollView>
        {form?.kind === 'supplier' && <SupplierForm supplier={supplier} products={products} onClose={() => setForm(undefined)} />}
        {form && form.kind !== 'supplier' && supplier && (
          <SupplierTransactionForm supplier={supplier} products={products} transaction={form.transaction}
            purchase={form.kind === 'purchase'} onClose={() => setForm(undefined)}
            onSaved={(date) => { setMonth(startOfMonth(date)); setForm(undefined); }} />
        )}
    </SafeAreaView>
  );
}

function Balance({ label, value, color }: { label: string; value: number; color?: string }) {
  return (
    <View style={styles.line}>
      <Text style={[styles.body, styles.grow]}>{label}</Text>
      <Text style={[styles.heading, color && value > 0 ? { color } : undefined]}>{formatINR(value)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { flexDirection: 'row', paddingHorizontal: 12, alignItems: 'center', gap: 4, borderBottomWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#fff' },
  content: { padding: 14, gap: 12, paddingBottom: 30 },
  card: { borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 12, backgroundColor: '#fff', padding: 13, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'space-between' },
  line: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  grow: { flex: 1 },
  numeric: { alignItems: 'flex-end', textAlign: 'right', flexShrink: 1 },
  title: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  heading: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  body: { fontSize: 14, color: '#334155' },
  muted: { fontSize: 13, color: '#475569' },
  owed: { color: '#B91C1C' },
  credit: { color: '#047857' },
  arrowButton: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  arrow: { color: '#1D4ED8', fontSize: 26 },
  disabled: { color: '#94A3B8' },
  actions: { flexDirection: 'row', gap: 8 },
  action: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 8, backgroundColor: '#EEF2FF', paddingHorizontal: 6 },
  selected: { backgroundColor: '#DBEAFE' },
  primary: { backgroundColor: '#1D4ED8' },
  primaryText: { color: '#fff', fontWeight: '700', textAlign: 'center' },
  link: { color: '#1D4ED8', fontWeight: '700', textAlign: 'center' },
  tools: { flexDirection: 'row', justifyContent: 'flex-end' },
});
