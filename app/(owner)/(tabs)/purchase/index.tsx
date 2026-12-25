import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, SectionList, StyleSheet, Text, View } from 'react-native';
import { Calendar } from 'react-native-calendars';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { ActionIcon, IconButton } from '../../../../src/components/ActionIcon';
import { DeliverySheet } from '../../../../src/components/DeliverySheets';
import { MonthNavigator } from '../../../../src/components/MonthNavigator';
import { SupplierBalanceBadge, SupplierIdentity } from '../../../../src/components/SupplierCardDetails';
import { SupplierTransactionForm } from '../../../../src/components/SupplierForms';
import { endOfMonth, startOfMonth, today } from '../../../../src/domain/dates';
import { formatINR } from '../../../../src/domain/money';
import { supplierCycle, type SupplierPurchase, type SupplierTransaction } from '../../../../src/domain/suppliers';
import { useProducts } from '../../../../src/hooks/useProducts';
import { suppliersEnabled, useSupplierChange, useSuppliers } from '../../../../src/hooks/useSuppliers';
import { useTranslation } from '../../../../src/i18n';

const quantityFormat = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 6 });

export default function OwnerPurchaseScreen() {
  const { t, language, dateLabel } = useTranslation();
  const ledger = useSuppliers();
  const catalog = useProducts();
  const change = useSupplierChange();
  const [view, setView] = useState<'history' | 'dues'>('history');
  const [period, setPeriod] = useState<'daily' | 'monthly'>('daily');
  const [selectedDate, setSelectedDate] = useState<string>();
  const [selectedMonth, setMonth] = useState<string>();
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [form, setForm] = useState<{ purchase?: SupplierPurchase }>();

  const currentDate = today();
  const date = selectedDate ?? currentDate;
  const month = selectedMonth ?? startOfMonth(currentDate);
  const start = period === 'daily' ? date : month;
  const end = period === 'daily' ? date : endOfMonth(month);
  const suppliers = [...(ledger.data?.suppliers ?? [])].sort((a, b) => a.name.localeCompare(b.name));
  const active = suppliers.filter(({ archived, rates }) => !archived && rates.length > 0);
  const products = catalog.data ?? [];
  const productMap = new Map(products.map((product) => [product.id, product]));
  const transactionsBySupplier = new Map<string, SupplierTransaction[]>();
  const purchasesBySupplier = new Map<string, SupplierPurchase[]>();
  const markedDates: Record<string, { marked?: boolean; selected?: boolean }> = {};

  for (const entry of ledger.data?.transactions ?? []) {
    const transactions = transactionsBySupplier.get(entry.supplierId) ?? [];
    transactions.push(entry);
    transactionsBySupplier.set(entry.supplierId, transactions);
    if (entry.kind !== 'purchase') continue;
    markedDates[entry.date] = { marked: true };
    if (entry.date < start || entry.date > end) continue;
    const purchases = purchasesBySupplier.get(entry.supplierId) ?? [];
    purchases.push(entry);
    purchasesBySupplier.set(entry.supplierId, purchases);
  }
  markedDates[date] = { ...markedDates[date], selected: true };

  const sections = suppliers.flatMap((supplier) => {
    const purchases = purchasesBySupplier.get(supplier.id);
    return purchases ? [{
      key: supplier.id,
      supplier,
      data: purchases.sort((a, b) => b.date.localeCompare(a.date)),
      totalPaise: purchases.reduce((sum, entry) => sum + entry.amountPaise, 0),
    }] : [];
  });

  function remove(purchase: SupplierPurchase) {
    Alert.alert(t('purchase_delete'), t('supplier_delete_transaction_message'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('delete'), style: 'destructive', onPress: () => change.mutate(
          { action: 'deleteTransaction', supplierId: purchase.supplierId, id: purchase.id },
          { onError: (error) => Alert.alert(t('error'), error.message) },
        ),
      },
    ]);
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={styles.title}>{t('tab_purchase')}</Text>
        {suppliersEnabled && (
          <Pressable accessibilityRole="button" disabled={!active.length || !catalog.data}
            style={[styles.primary, (!active.length || !catalog.data) && styles.disabled]} onPress={() => setForm({})}>
            <Text style={styles.primaryText}>{t('add_supplier_purchase')}</Text>
          </Pressable>
        )}
      </View>
      {!suppliersEnabled ? <Text style={styles.message}>{t('supplier_ledger_unavailable')}</Text> :
        (ledger.isError && !ledger.data) || (catalog.isError && !catalog.data) ? (
          <Pressable accessibilityRole="button" style={styles.message} onPress={() => {
            void ledger.refetch();
            void catalog.refetch();
          }}><Text style={styles.link}>{t('error')} · {t('retry')}</Text></Pressable>
        ) : !ledger.data || !catalog.data ? <ActivityIndicator style={styles.message} color="#2563EB" /> : (
          <>
            <View accessibilityRole="tablist" style={styles.viewTabs}>
              {(['history', 'dues'] as const).map((option) => (
                <Pressable key={option} accessibilityRole="tab" accessibilityState={{ selected: view === option }}
                  style={[styles.tab, view === option && styles.selected]} onPress={() => setView(option)}>
                  <Text style={view === option ? styles.link : styles.muted}>{t(option === 'history' ? 'purchase_history' : 'purchase_dues')}</Text>
                </Pressable>
              ))}
            </View>
            {!active.length && (
              <Pressable accessibilityRole="button" style={styles.message} onPress={() => router.push('/(owner)/suppliers')}>
                <Text style={styles.note}>{t('purchase_need_supplier')}</Text>
                <Text style={styles.link}>{t('suppliers_title')} ›</Text>
              </Pressable>
            )}
            {view === 'history' ? (
              <SectionList
                sections={sections}
                keyExtractor={(item) => item.id}
                stickySectionHeadersEnabled={false}
                contentContainerStyle={styles.content}
                ListHeaderComponent={(
                  <View style={styles.filters}>
                    <View accessibilityRole="tablist" style={styles.row}>
                      {(['daily', 'monthly'] as const).map((option) => (
                        <Pressable key={option} accessibilityRole="tab" accessibilityState={{ selected: period === option }}
                          style={[styles.tab, period === option && styles.selected]} onPress={() => setPeriod(option)}>
                          <Text style={period === option ? styles.link : styles.muted}>{t(`payout_${option}`)}</Text>
                        </Pressable>
                      ))}
                    </View>
                    {period === 'monthly' ? <MonthNavigator month={month} onChange={setMonth} /> : (
                      <View style={styles.row}>
                        <Pressable accessibilityRole="button" style={[styles.control, styles.grow]} onPress={() => setCalendarOpen(true)}>
                          <ActionIcon name="calendar" size={16} />
                          <Text style={styles.link}>{dateLabel(date)} ▾</Text>
                        </Pressable>
                        {selectedDate && <Pressable accessibilityRole="button" style={styles.control}
                          onPress={() => setSelectedDate(undefined)}><Text style={styles.link}>{t('tab_today')}</Text></Pressable>}
                      </View>
                    )}
                    <View style={[styles.row, styles.periodTotal]}>
                      <Text style={[styles.totalLabel, styles.grow]}>{t('supplier_purchase_total')}</Text>
                      <Text style={styles.totalValue}>{formatINR(sections.reduce((sum, section) => sum + section.totalPaise, 0))}</Text>
                    </View>
                  </View>
                )}
                ListEmptyComponent={<Text style={styles.message}>{t('purchase_empty_period')}</Text>}
                renderSectionHeader={({ section }) => (
                  <View style={[styles.row, styles.groupHeader]}>
                    <SupplierIdentity supplier={section.supplier} />
                    <View style={styles.right}>
                      <Text style={styles.muted}>{t('supplier_purchase_total')}</Text>
                      <Text style={styles.heading}>{formatINR(section.totalPaise)}</Text>
                    </View>
                  </View>
                )}
                renderItem={({ item, section }) => {
                  const product = productMap.get(item.productId);
                  const name = (language === 'hi' ? product?.nameHi : product?.nameEn) ?? item.productId;
                  const unit = product ? ` ${t(`unit_${product.unit}`)}` : '';
                  return (
                    <View style={styles.purchase}>
                      <View style={styles.row}>
                        <Text style={[styles.heading, styles.grow]}>{name}</Text>
                        <Text style={styles.heading}>{formatINR(item.amountPaise)}</Text>
                      </View>
                      <View style={styles.row}>
                        <View style={styles.grow}>
                          <Text style={styles.muted}>{quantityFormat.format(item.quantity)}{unit} × {formatINR(item.unitPaise)}</Text>
                          {period === 'monthly' && <Text style={styles.muted}>{dateLabel(item.date)}</Text>}
                          {item.rate.kind === 'fat_snf' && (
                            <Text style={styles.muted}>FAT {item.fat}%{item.snf === undefined ? '' : ` · SNF ${item.snf}%`}</Text>
                          )}
                        </View>
                        {!section.supplier.archived && (
                          <View style={styles.tools}>
                            <IconButton name="edit" label={`${t('purchase_edit')} · ${name}`} disabled={change.isPending} onPress={() => setForm({ purchase: item })} />
                            <IconButton name="delete" label={`${t('purchase_delete')} · ${name}`} disabled={change.isPending} tone="danger" onPress={() => remove(item)} />
                          </View>
                        )}
                      </View>
                      {!!item.note && <Text style={[styles.note, styles.purchaseNote]}>{item.note}</Text>}
                    </View>
                  );
                }}
              />
            ) : (
              <ScrollView contentContainerStyle={styles.content}>
                <Text style={styles.muted}>{t('purchase_dues_as_of', { date: dateLabel(currentDate) })}</Text>
                {!suppliers.length && <Text style={styles.message}>{t('supplier_empty')}</Text>}
                {suppliers.map((supplier) => {
                  const balance = supplierCycle(transactionsBySupplier.get(supplier.id) ?? [], currentDate);
                  return (
                    <View key={supplier.id} style={[styles.row, styles.dueCard]}>
                      <SupplierIdentity supplier={supplier} />
                      <SupplierBalanceBadge {...balance} />
                    </View>
                  );
                })}
              </ScrollView>
            )}
          </>
        )}
      {period === 'daily' && calendarOpen && (
        <DeliverySheet title={t('choose_date')} onClose={() => setCalendarOpen(false)}>
          <Calendar initialDate={date} maxDate={currentDate} markedDates={markedDates} hideExtraDays
            onDayPress={({ dateString }) => { setSelectedDate(dateString === today() ? undefined : dateString); setCalendarOpen(false); }} />
        </DeliverySheet>
      )}
      {form && (
        <SupplierTransactionForm supplierOptions={active} products={products} transaction={form.purchase} purchase
          onClose={() => setForm(undefined)}
          onSaved={(savedDate) => {
            setView('history');
            setSelectedDate(savedDate === today() ? undefined : savedDate);
            setMonth(startOfMonth(savedDate));
            setForm(undefined);
          }} />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14, gap: 10, backgroundColor: '#fff' },
  title: { color: '#0F172A', fontSize: 22, fontWeight: '800', flexShrink: 1 },
  heading: { color: '#0F172A', fontSize: 15, fontWeight: '700' },
  muted: { color: '#475569', fontSize: 13 },
  message: { color: '#475569', margin: 14 },
  note: { color: '#334155', fontSize: 14 },
  viewTabs: { flexDirection: 'row', paddingHorizontal: 14, paddingBottom: 10, gap: 8, backgroundColor: '#fff', borderBottomWidth: 1, borderColor: '#E2E8F0' },
  tab: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, borderRadius: 8, backgroundColor: '#F1F5F9' },
  selected: { backgroundColor: '#DBEAFE' },
  control: { minHeight: 44, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, backgroundColor: '#F1F5F9', borderRadius: 8, paddingHorizontal: 10 },
  primary: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, backgroundColor: '#1D4ED8', borderRadius: 8, flexShrink: 1 },
  primaryText: { color: '#fff', fontWeight: '700', textAlign: 'center' },
  disabled: { opacity: 0.5 },
  link: { color: '#1D4ED8', fontWeight: '700', textAlign: 'center' },
  content: { padding: 14, paddingBottom: 24 },
  filters: { backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#E2E8F0', gap: 8, padding: 10 },
  periodTotal: { padding: 10, backgroundColor: '#EFF6FF', borderRadius: 8 },
  totalLabel: { color: '#1E3A8A', fontWeight: '600', fontSize: 13 },
  totalValue: { color: '#1E3A8A', fontSize: 17, fontWeight: '800', fontVariant: ['tabular-nums'] },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  grow: { flex: 1 },
  right: { alignItems: 'flex-end', flexShrink: 1 },
  groupHeader: { marginTop: 16, marginBottom: 6, padding: 10, backgroundColor: '#EAF1FB', borderRadius: 10 },
  purchase: { marginBottom: 6, paddingHorizontal: 12, paddingVertical: 9, gap: 2, backgroundColor: '#fff', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 10 },
  purchaseNote: { padding: 7, backgroundColor: '#F8FAFC', borderRadius: 6 },
  tools: { flexDirection: 'row', justifyContent: 'flex-end' },
  dueCard: { marginBottom: 8, padding: 11, borderRadius: 10, backgroundColor: '#fff', borderWidth: 1, borderColor: '#E2E8F0' },
});
