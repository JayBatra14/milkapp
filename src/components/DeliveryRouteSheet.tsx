import { useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Customer } from '../domain/types';
import { useDeliveryRoute, useSaveDeliveryRoute } from '../hooks/useDeliveryPlanning';
import { useTranslation } from '../i18n';
import { AddressLine } from './AddressLine';
import { DeliverySheet } from './DeliverySheets';

export function DeliveryRouteSheet({ agentId, onClose }: { agentId: string; onClose: () => void }) {
  const { t, text } = useTranslation();
  const route = useDeliveryRoute(agentId);
  const saveRoute = useSaveDeliveryRoute(agentId);
  const [draft, setDraft] = useState<Customer[]>();
  const busy = useRef(false);
  const customers = draft ?? route.data ?? [];

  function move(index: number, next: number) {
    const reordered = [...customers];
    [reordered[index], reordered[next]] = [reordered[next], reordered[index]];
    setDraft(reordered);
  }

  async function save() {
    if (!draft || busy.current) return;
    busy.current = true;
    try {
      await saveRoute.mutateAsync(draft.map((customer) => customer.id));
      onClose();
    } catch (error) {
      Alert.alert(t('error'), error instanceof Error ? error.message : t('retry'));
    } finally {
      busy.current = false;
    }
  }

  return (
    <DeliverySheet title={t('delivery_route')} onClose={() => { if (!busy.current) onClose(); }}>
      {route.isLoading ? <ActivityIndicator color="#2563EB" /> : route.isError && !route.data ? (
        <Pressable accessibilityRole="button" onPress={() => void route.refetch()}>
          <Text style={styles.link}>{t('error')} · {t('retry')}</Text>
        </Pressable>
      ) : !customers.length ? <Text style={styles.meta}>{t('empty_state')}</Text> : customers.map((customer, index) => (
        <View key={customer.id} style={styles.row}>
          <Text style={styles.position}>{index + 1}</Text>
          <View style={styles.details}>
            <Text style={styles.name}>{text(customer.name)}</Text>
            <AddressLine address={customer.address} landmark={customer.landmark} />
          </View>
          {([-1, 1] as const).map((step) => {
            const next = index + step;
            const disabled = saveRoute.isPending || next < 0 || next >= customers.length;
            return (
              <Pressable accessibilityRole="button" key={step}
                accessibilityLabel={`${t(step < 0 ? 'route_move_up' : 'route_move_down')} · ${text(customer.name)}`}
                disabled={disabled} style={[styles.step, disabled && styles.disabled]} onPress={() => move(index, next)}>
                <Text style={styles.link}>{step < 0 ? '↑' : '↓'}</Text>
              </Pressable>
            );
          })}
        </View>
      ))}
      <Pressable accessibilityRole="button" disabled={!draft || saveRoute.isPending}
        style={[styles.save, !draft && styles.disabled]} onPress={() => void save()}>
        {saveRoute.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>{t('save')}</Text>}
      </Pressable>
    </DeliverySheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 4, alignItems: 'center', paddingVertical: 5, borderBottomWidth: 1, borderColor: '#E2E8F0' },
  details: { flex: 1, gap: 3 },
  position: { minWidth: 24, color: '#1D4ED8', fontWeight: '700' },
  name: { color: '#0F172A', fontWeight: '700' },
  meta: { color: '#475569' },
  link: { color: '#1D4ED8', fontWeight: '700', fontSize: 16 },
  step: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EFF6FF', borderRadius: 8 },
  disabled: { opacity: 0.4 },
  save: { minHeight: 44, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1D4ED8' },
  saveText: { color: '#fff', fontWeight: '700' },
});
