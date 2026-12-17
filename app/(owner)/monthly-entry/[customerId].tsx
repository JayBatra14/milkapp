import { useRef, useState } from 'react';
import { router, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { ActivityIndicator, Alert, FlatList, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { eachDayOfPeriod, endOfMonth, formatMonthYear, fromDateString, nextMonthStart, prevMonthStart, startOfMonth, today } from '../../../src/domain/dates';
import { entryCellKey, entryShifts, monthlyEntryQuantities, parseEntryQuantity, type MonthlyEntryChange } from '../../../src/domain/monthlyEntries';
import type { DateString, Shift } from '../../../src/domain/types';
import { useBillsByCustomer } from '../../../src/hooks/useBills';
import { useCustomer } from '../../../src/hooks/useCustomers';
import { monthlyEntriesEnabled, useMonthlyEntries, useSaveMonthlyEntries } from '../../../src/hooks/useMonthlyEntries';
import { useProducts } from '../../../src/hooks/useProducts';
import { useTranslation } from '../../../src/i18n';

type Draft = Omit<MonthlyEntryChange, 'quantity'> & { text: string };

export default function MonthlyEntryScreen() {
  const { customerId = '' } = useLocalSearchParams<{ customerId: string }>();
  const { t, language } = useTranslation();
  const [month, setMonth] = useState(() => startOfMonth(today()));
  const [productId, setProductId] = useState<string>();
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const saving = useRef(false);
  const customer = useCustomer(customerId);
  const products = useProducts();
  const orders = useMonthlyEntries(customerId, month);
  const bills = useBillsByCustomer(customerId);
  const save = useSaveMonthlyEntries(customerId, month);
  const queries = [customer, products, orders, bills];
  const existing = monthlyEntryQuantities(orders.data ?? []);
  const usedProducts = new Set(orders.data?.flatMap((order) => order.items.map((item) => item.productId)));
  const options = (products.data ?? []).filter((product) => !product.isArchived ||
    usedProducts.has(product.id) || Object.values(drafts).some((draft) => draft.productId === product.id))
    .sort((a, b) => Number(usedProducts.has(b.id)) - Number(usedProducts.has(a.id)));
  const product = options.find((option) => option.id === productId) ?? options[0];
  const dates = eachDayOfPeriod(month, endOfMonth(month));
  const locale = language === 'hi' ? 'hi-IN' : 'en-IN';
  const dayFormat = new Intl.DateTimeFormat(locale, { day: '2-digit', month: 'short', timeZone: 'Asia/Kolkata' });
  const weekdayFormat = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'Asia/Kolkata' });
  const changes: MonthlyEntryChange[] = [];
  let invalid = false;
  for (const { text, ...draft } of Object.values(drafts)) {
    const quantity = parseEntryQuantity(text);
    if (quantity === undefined) invalid = true;
    else if (quantity !== draft.previousQuantity) changes.push({ ...draft, quantity });
  }
  const added = changes.filter((change) => !change.previousQuantity).length;
  const removed = changes.filter((change) => !change.quantity).length;
  const dirty = changes.length > 0 || invalid;

  function confirmDiscard(onDiscard: () => void) {
    Alert.alert(t('discard_monthly_entry'), t('discard_monthly_entry_message'), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('discard_changes'), style: 'destructive', onPress: onDiscard },
    ]);
  }

  usePreventRemove(dirty || save.isPending, ({ repeat }) => {
    if (!saving.current) confirmDiscard(() => {
      setDrafts({});
      repeat();
    });
  });

  function switchMonth(next: DateString) {
    const changeMonth = () => {
      Keyboard.dismiss();
      setDrafts({});
      setMonth(next);
    };
    if (dirty) confirmDiscard(changeMonth);
    else changeMonth();
  }

  function edit(date: DateString, shift: Shift, id: string, text: string) {
    const key = entryCellKey(date, shift, id);
    setDrafts((previous) => ({
      ...previous,
      [key]: { date, shift, productId: id, text, previousQuantity: previous[key]?.previousQuantity ?? existing.get(key) ?? 0 },
    }));
  }

  async function persist() {
    if (saving.current || !changes.length || invalid) return;
    saving.current = true;
    Keyboard.dismiss();
    try {
      await save.mutateAsync(changes);
      setDrafts({});
      Alert.alert(t('monthly_entries_saved'));
    } catch (error) {
      Alert.alert(t('error'), error instanceof Error ? error.message : t('retry'));
    } finally {
      saving.current = false;
    }
  }

  function confirmSave() {
    const affectsIssuedBill = bills.data?.some((bill) => bill.issuedAt &&
      changes.some((change) => change.date <= bill.periodEnd));
    if (removed || affectsIssuedBill) {
      Alert.alert(t('save_monthly_entries'), affectsIssuedBill ? t('bulk_bill_warning') : t('bulk_remove_warning'), [
        { text: t('cancel'), style: 'cancel' },
        { text: t('save'), onPress: () => void persist() },
      ]);
    } else void persist();
  }

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('back')} style={styles.nav} onPress={() => {
          if (router.canGoBack()) router.back();
          else router.replace('/(owner)/customers');
        }}><Text style={styles.link}>‹</Text></Pressable>
        <View style={styles.grow}>
          <Text accessibilityRole="header" style={styles.title}>{t('monthly_bulk_entry')}</Text>
          {!!customer.data && <Text style={styles.secondary}>{customer.data.name}</Text>}
        </View>
      </View>
      {!monthlyEntriesEnabled ? <Text style={styles.notice}>{t('monthly_entry_unavailable')}</Text> :
        queries.some((query) => query.isLoading) ? <ActivityIndicator style={styles.notice} color="#2563EB" /> :
        queries.some((query) => query.isError && !query.data) ? (
          <Pressable style={styles.notice} accessibilityRole="button" onPress={() => void Promise.all(queries.map((query) => query.refetch()))}>
            <Text style={styles.link}>{t('error')} · {t('retry')}</Text>
          </Pressable>
        ) : !customer.data ? <Text style={styles.notice}>{t('customer_missing')}</Text> : (
          <KeyboardAvoidingView style={styles.grow} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <View style={styles.controls}>
              <View style={styles.month}>
                <Pressable accessibilityRole="button" accessibilityLabel={t('previous_month')} style={styles.nav} disabled={save.isPending}
                  onPress={() => switchMonth(prevMonthStart(month))}><Text style={styles.link}>‹</Text></Pressable>
                <Text style={styles.monthText}>{formatMonthYear(month)}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel={t('next_month')} style={styles.nav} disabled={save.isPending}
                  onPress={() => switchMonth(nextMonthStart(month))}><Text style={styles.link}>›</Text></Pressable>
              </View>
              {options.length ? (
                <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                  {options.map((option) => {
                    const selected = option.id === product?.id;
                    return (
                      <Pressable key={option.id} accessibilityRole="button" accessibilityState={{ selected }}
                        style={[styles.chip, selected && styles.chipSelected]} onPress={() => setProductId(option.id)}>
                        <Text style={selected ? styles.chipTextSelected : styles.chipText}>
                          {language === 'hi' ? option.nameHi : option.nameEn}{selected ? ` · ${t(`unit_${option.unit}`)}` : ''}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              ) : <Text style={styles.secondary}>{t('empty_state')}</Text>}
              {!!product && <Text style={styles.secondary}>{t('monthly_entry_hint')}</Text>}
            </View>
            {product && (
              <>
                <View style={[styles.gridRow, styles.columnHeader]}>
                  <Text style={[styles.column, styles.dayColumn]}>{t('entry_date')}</Text>
                  {entryShifts.map((shift) => <Text style={styles.column} key={shift}>{t(`shift_${shift}`)}</Text>)}
                </View>
                <FlatList
                  data={dates}
                  keyExtractor={(date) => date}
                  keyboardShouldPersistTaps="handled"
                  keyboardDismissMode="on-drag"
                  style={styles.grow}
                  renderItem={({ item: date }) => {
                    const calendarDay = fromDateString(date);
                    const label = dayFormat.format(calendarDay);
                    return (
                      <View style={styles.gridRow}>
                        <View style={styles.dayColumn}>
                          <Text style={styles.date}>{label}</Text>
                          <Text style={styles.secondary}>{weekdayFormat.format(calendarDay)}</Text>
                        </View>
                        {entryShifts.map((shift) => {
                          const key = entryCellKey(date, shift, product.id);
                          const original = existing.get(key) ?? 0;
                          const draft = drafts[key];
                          const changed = draft && parseEntryQuantity(draft.text) !== draft.previousQuantity;
                          return (
                            <TextInput key={key} accessibilityLabel={`${label} · ${t(`shift_${shift}`)}`}
                              style={[styles.input, changed && styles.inputChanged, draft && parseEntryQuantity(draft.text) === undefined && styles.inputInvalid]}
                              placeholder="—" placeholderTextColor="#64748B" selectTextOnFocus keyboardType="decimal-pad"
                              editable={!save.isPending} value={draft?.text ?? (original ? String(original) : '')}
                              onChangeText={(text) => edit(date, shift, product.id, text)} />
                          );
                        })}
                      </View>
                    );
                  }}
                />
                <View style={styles.footer}>
                  <Text accessibilityLiveRegion="polite" style={invalid ? styles.errorText : styles.secondary}>
                    {invalid ? t('monthly_quantity_error') : t('monthly_change_counts', { added, changed: changes.length - added - removed, removed })}
                  </Text>
                  <View style={styles.footerActions}>
                    {dirty && <Pressable accessibilityRole="button" style={styles.nav} disabled={save.isPending}
                      onPress={() => confirmDiscard(() => setDrafts({}))}><Text style={styles.link}>{t('discard_changes')}</Text></Pressable>}
                    <Pressable accessibilityRole="button" disabled={!changes.length || invalid || save.isPending}
                      style={[styles.save, (!changes.length || invalid || save.isPending) && styles.disabled]} onPress={confirmSave}>
                      {save.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>{t('save')}</Text>}
                    </Pressable>
                  </View>
                </View>
              </>
            )}
          </KeyboardAvoidingView>
        )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FAFC' },
  grow: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderBottomWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#fff' },
  title: { color: '#0F172A', fontSize: 20, fontWeight: '800' },
  secondary: { color: '#475569', fontSize: 13 },
  nav: { minWidth: 44, minHeight: 44, paddingHorizontal: 10, justifyContent: 'center', alignItems: 'center' },
  link: { color: '#1D4ED8', fontSize: 14, fontWeight: '700' },
  notice: { margin: 16, color: '#475569' },
  controls: { padding: 14, gap: 8, backgroundColor: '#fff' },
  month: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#F1F5F9', borderRadius: 10 },
  monthText: { color: '#0F172A', fontWeight: '700' },
  chips: { gap: 8 },
  chip: { minHeight: 44, paddingHorizontal: 12, borderRadius: 22, borderWidth: 1, borderColor: '#CBD5E1', justifyContent: 'center' },
  chipSelected: { backgroundColor: '#DBEAFE', borderColor: '#60A5FA' },
  chipText: { color: '#334155', fontWeight: '600' },
  chipTextSelected: { color: '#1E40AF', fontWeight: '700' },
  gridRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6, paddingHorizontal: 14, borderBottomWidth: 1, borderColor: '#E2E8F0' },
  columnHeader: { backgroundColor: '#E2E8F0', paddingVertical: 10 },
  column: { flex: 1, textAlign: 'center', color: '#334155', fontWeight: '700' },
  dayColumn: { flex: 1, textAlign: 'left' },
  date: { color: '#0F172A', fontWeight: '700' },
  input: { flex: 1, minHeight: 44, textAlign: 'center', color: '#0F172A', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, backgroundColor: '#fff' },
  inputChanged: { backgroundColor: '#DBEAFE', borderColor: '#2563EB' },
  inputInvalid: { backgroundColor: '#FEF2F2', borderColor: '#B91C1C' },
  footer: { gap: 6, padding: 12, backgroundColor: '#fff', borderTopWidth: 1, borderColor: '#E2E8F0' },
  footerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  errorText: { color: '#B91C1C', fontSize: 13 },
  save: { flex: 1, minHeight: 44, backgroundColor: '#1D4ED8', borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  saveText: { color: '#fff', fontWeight: '800' },
  disabled: { opacity: 0.5 },
});
