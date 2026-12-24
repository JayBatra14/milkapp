import { useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput } from 'react-native';
import type { Customer, DeliveryLocation } from '../domain/types';
import { customerLocationsEnabled, useCreateAgentCustomer } from '../hooks/useCustomers';
import { useTranslation } from '../i18n';
import { DeliverySheet } from './DeliverySheets';
import { CustomerLocationField } from './CustomerLocationField';

export function AgentCustomerSheet({ onClose, onCreated }: { onClose: () => void; onCreated: (customer: Customer) => void }) {
  const { t } = useTranslation();
  const create = useCreateAgentCustomer();
  const busy = useRef(false);
  const [fields, setFields] = useState({ name: '', address: '', phone: '', landmark: '' });
  const [location, setLocation] = useState<DeliveryLocation>();

  async function save() {
    if (busy.current || !fields.address.trim()) return;
    busy.current = true;
    try {
      const customer = await create.mutateAsync({ ...fields, deliveryLocation: location });
      onCreated(customer);
    } catch (error) {
      Alert.alert(t('error'), error instanceof Error ? error.message : t('retry'));
    } finally {
      busy.current = false;
    }
  }

  return (
    <DeliverySheet title={t('add_customer')} onClose={() => { if (!busy.current) onClose(); }}>
      <Text style={styles.hint}>{t('new_customer_default_name')}</Text>
      {(['name', 'address', 'phone', 'landmark'] as const).map((field) => (
        <TextInput key={field} accessibilityLabel={t(`customer_${field}`)} placeholder={t(`customer_${field}`)}
          placeholderTextColor="#64748B" style={styles.input} keyboardType={field === 'phone' ? 'phone-pad' : 'default'}
          editable={!create.isPending} value={fields[field]} onChangeText={(text) => setFields((previous) => ({ ...previous, [field]: text }))} />
      ))}
      {customerLocationsEnabled && <CustomerLocationField value={location} captured={!!location} disabled={create.isPending} onCapture={setLocation} />}
      <Pressable accessibilityRole="button" disabled={!fields.address.trim() || create.isPending}
        style={[styles.save, !fields.address.trim() && styles.disabled]} onPress={() => void save()}>
        {create.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>{t('save')}</Text>}
      </Pressable>
    </DeliverySheet>
  );
}

const styles = StyleSheet.create({
  hint: { color: '#475569', fontSize: 13 },
  input: { minHeight: 44, borderWidth: 1, borderColor: '#94A3B8', borderRadius: 8, paddingHorizontal: 10, color: '#0F172A' },
  save: { minHeight: 44, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1D4ED8' },
  disabled: { opacity: 0.5 },
  saveText: { color: '#fff', fontWeight: '700' },
});
