import { useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput } from 'react-native';
import { emptyBottleBalance, parseBottleCount, type BottleBalance } from '../domain/bottles';
import { useSetPendingBottles } from '../hooks/useBottles';
import { useTranslation } from '../i18n';
import { BottleCounts } from './BottleCounts';
import { DeliverySheet } from './DeliverySheets';

export function EditBottleBalanceSheet({ customer, balance = emptyBottleBalance, onClose }: {
  customer: { id: string; name: string };
  balance?: BottleBalance;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const update = useSetPendingBottles();
  const saving = useRef(false);
  const [value, setValue] = useState(String(balance.pending));

  async function save() {
    if (saving.current) return;
    const count = parseBottleCount(value);
    if (count === undefined || count > balance.given) {
      Alert.alert(t('error'), t('pending_bottles_range', { max: balance.given }));
      return;
    }
    saving.current = true;
    try {
      await update.mutateAsync({ customerId: customer.id, count });
      onClose();
    } catch {
      Alert.alert(t('error'), t('bottle_update_failed'));
    } finally {
      saving.current = false;
    }
  }

  return (
    <DeliverySheet title={t('edit_pending_bottles')} onClose={() => { if (!saving.current) onClose(); }}>
      <Text style={styles.name}>{customer.name}</Text>
      <BottleCounts balance={balance} />
      <Text style={styles.label}>{t('bottles_pending')}</Text>
      <TextInput accessibilityLabel={t('bottles_pending')} style={styles.input} keyboardType="number-pad" selectTextOnFocus value={value} onChangeText={setValue} editable={!update.isPending} />
      <Pressable accessibilityRole="button" style={styles.save} disabled={update.isPending} onPress={() => void save()}>
        {update.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>{t('save')}</Text>}
      </Pressable>
    </DeliverySheet>
  );
}

const styles = StyleSheet.create({
  name: { color: '#0F172A', fontSize: 16, fontWeight: '700' },
  label: { color: '#334155', fontSize: 14, fontWeight: '600' },
  input: { minHeight: 44, borderWidth: 1, borderColor: '#94A3B8', borderRadius: 8, paddingHorizontal: 12, color: '#0F172A' },
  save: { minHeight: 44, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1D4ED8' },
  saveText: { color: '#fff', fontWeight: '700' },
});
