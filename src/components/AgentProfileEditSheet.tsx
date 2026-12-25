import { useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { Agent, DeliveryLocation } from '../domain/types';
import { useUpdateAgent } from '../hooks/useAgents';
import { useTranslation } from '../i18n';
import { CustomerLocationField } from './CustomerLocationField';
import { DeliverySheet } from './DeliverySheets';

export function AgentProfileEditSheet({ agent, onClose }: { agent: Agent; onClose: () => void }) {
  const { t } = useTranslation();
  const update = useUpdateAgent();
  const busy = useRef(false);
  const [fields, setFields] = useState({
    name: agent.name, phone: agent.phone, area: agent.area, nameHi: agent.nameHi ?? '', areaHi: agent.areaHi ?? '',
  });
  const [pin, setPin] = useState<DeliveryLocation>();

  async function save() {
    if (busy.current) return;
    const name = fields.name.trim();
    const phone = fields.phone.trim();
    const area = fields.area.trim();
    if (!name || !phone || !area) {
      Alert.alert(t('error'), t('agent_required'));
      return;
    }
    busy.current = true;
    try {
      await update.mutateAsync({ id: agent.id, patch: {
        name, phone, area, nameHi: fields.nameHi.trim(), areaHi: fields.areaHi.trim(),
        ...(pin ? { location: pin } : {}),
      } });
      onClose();
    } catch (error) {
      Alert.alert(t('error'), error instanceof Error ? error.message : t('retry'));
    } finally {
      busy.current = false;
    }
  }

  return (
    <DeliverySheet title={t('edit_agent')} onClose={() => { if (!busy.current) onClose(); }}>
      {([['name', 'agent_name'], ['phone', 'agent_phone'], ['area', 'agent_area'],
        ['nameHi', 'agent_name_hindi'], ['areaHi', 'agent_area_hindi']] as const).map(([field, label]) => (
        <View key={field}>
          <Text style={styles.label}>{t(label)}</Text>
          <TextInput accessibilityLabel={t(label)} style={styles.input} value={fields[field]}
            keyboardType={field === 'phone' ? 'phone-pad' : 'default'} editable={!update.isPending}
            onChangeText={(value) => setFields((previous) => ({ ...previous, [field]: value }))} />
        </View>
      ))}
      <CustomerLocationField profile value={pin ?? agent.location} captured={!!pin} disabled={update.isPending} onCapture={setPin} />
      <Pressable accessibilityRole="button" disabled={update.isPending} style={styles.save} onPress={() => void save()}>
        {update.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>{t('save')}</Text>}
      </Pressable>
    </DeliverySheet>
  );
}

const styles = StyleSheet.create({
  label: { color: '#475569', fontSize: 13, marginBottom: 4 },
  input: { minHeight: 44, borderWidth: 1, borderColor: '#94A3B8', borderRadius: 8, paddingHorizontal: 10, color: '#0F172A' },
  save: { minHeight: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1D4ED8', borderRadius: 8 },
  saveText: { color: '#fff', fontWeight: '700' },
});
