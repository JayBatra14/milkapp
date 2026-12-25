import { useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Calendar } from 'react-native-calendars';
import { today, formatDate } from '../domain/dates';
import { toPaise } from '../domain/money';
import type { Customer, CustomerEntryKind, PaymentMode } from '../domain/types';
import { useCreatePayment } from '../hooks/usePayments';
import { useTranslation } from '../i18n';
import { DeliverySheet } from './DeliverySheets';

const modes: PaymentMode[] = ['cash', 'upi', 'bank', 'cheque'];

export function CustomerEntrySheet({ customer, kind, onClose }: { customer: Customer; kind: CustomerEntryKind; onClose: () => void }) {
  const { t, text } = useTranslation();
  const save = useCreatePayment();
  const saving = useRef(false);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today);
  const [mode, setMode] = useState<PaymentMode>('cash');
  const [note, setNote] = useState('');
  const [showCalendar, setShowCalendar] = useState(false);

  async function submit() {
    if (saving.current) return;
    const value = amount.trim().replace(',', '.');
    const amountPaise = toPaise(Number(value));
    if (!/^\d+(\.\d{1,2})?$/.test(value) || !Number.isSafeInteger(amountPaise) || amountPaise <= 0) {
      Alert.alert(t('error'), t('customer_entry_amount_error'));
      return;
    }
    saving.current = true;
    try {
      await save.mutateAsync({ customerId: customer.id, kind, amountPaise, date, mode, note: note.trim() || undefined, allocations: [] });
      onClose();
    } catch (error) {
      Alert.alert(t('error'), error instanceof Error ? error.message : t('retry'));
    } finally {
      saving.current = false;
    }
  }

  return (
    <DeliverySheet title={t(`add_entry_${kind}`)} onClose={() => { if (!saving.current) onClose(); }}>
      <Text style={styles.name}>{text(customer.name)}</Text>
      {kind === 'previous_due' && <Text style={styles.hint}>{t('previous_due_hint')}</Text>}
      <Text style={styles.label}>{t('payment_amount')}</Text>
      <TextInput accessibilityLabel={t('payment_amount')} keyboardType="decimal-pad" style={styles.input}
        value={amount} onChangeText={setAmount} editable={!save.isPending} />
      <Text style={styles.label}>{t('entry_date')}</Text>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: showCalendar }} disabled={save.isPending}
        style={[styles.input, styles.date]} onPress={() => setShowCalendar((visible) => !visible)}>
        <Text style={styles.link}>{formatDate(date)} ▾</Text>
      </Pressable>
      {showCalendar && (
        <Calendar current={date} maxDate={today()} markedDates={{ [date]: { selected: true } }} onDayPress={(day) => {
          setDate(day.dateString);
          setShowCalendar(false);
        }} />
      )}
      <Text style={styles.label}>{t('payment_mode')}</Text>
      <View style={styles.modes}>
        {modes.map((option) => (
          <Pressable key={option} accessibilityRole="radio" accessibilityState={{ checked: mode === option }}
            disabled={save.isPending} style={[styles.mode, mode === option && styles.selected]} onPress={() => setMode(option)}>
            <Text style={mode === option ? styles.link : styles.label}>{t(`payment_${option}`)}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.label}>{t('note')}</Text>
      <TextInput accessibilityLabel={t('note')} style={[styles.input, styles.note]} multiline
        value={note} onChangeText={setNote} editable={!save.isPending} />
      <Pressable accessibilityRole="button" style={styles.save} disabled={save.isPending} onPress={() => void submit()}>
        {save.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>{t('save')}</Text>}
      </Pressable>
    </DeliverySheet>
  );
}

const styles = StyleSheet.create({
  name: { fontWeight: '800', fontSize: 16, color: '#0F172A' },
  label: { color: '#334155', fontSize: 13, fontWeight: '700' },
  hint: { color: '#475569', fontSize: 13 },
  input: { minHeight: 44, paddingHorizontal: 10, borderWidth: 1, borderColor: '#94A3B8', borderRadius: 8, color: '#0F172A' },
  date: { justifyContent: 'center' },
  note: { minHeight: 62, paddingTop: 8, textAlignVertical: 'top' },
  link: { color: '#1D4ED8', fontSize: 13, fontWeight: '700' },
  modes: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  mode: { minHeight: 44, paddingHorizontal: 10, justifyContent: 'center', backgroundColor: '#F1F5F9', borderRadius: 8 },
  selected: { backgroundColor: '#DBEAFE' },
  save: { minHeight: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1D4ED8', borderRadius: 8 },
  saveText: { color: '#fff', fontWeight: '700' },
});
