import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Location from 'expo-location';
import { isDeliveryLocation } from '../domain/customerLocation';
import type { DeliveryLocation } from '../domain/types';
import { useTranslation } from '../i18n';
import { ActionIcon } from './ActionIcon';

export function CustomerLocationField({ value, captured, disabled, onCapture, profile = false }: {
  value?: DeliveryLocation; captured?: boolean; disabled?: boolean; onCapture: (value: DeliveryLocation) => void;
  profile?: boolean;
}) {
  const { t } = useTranslation();
  const title = t(profile ? 'agent_profile_location' : 'customer_location');
  const mounted = useRef(false);
  const busy = useRef(false);
  const [finding, setFinding] = useState(false);
  const [accuracy, setAccuracy] = useState<number>();

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  async function capture() {
    if (busy.current) return;
    busy.current = true;
    setFinding(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!mounted.current) return;
      if (!permission.granted) {
        Alert.alert(title, t('customer_location_permission'));
        return;
      }
      const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      if (!mounted.current) return;
      const pin = { latitude: coords.latitude, longitude: coords.longitude };
      if (!isDeliveryLocation(pin)) throw new Error('Invalid coordinates.');
      setAccuracy(coords.accuracy == null ? undefined : Math.round(coords.accuracy));
      onCapture(pin);
    } catch {
      if (mounted.current) Alert.alert(title, t('customer_location_unavailable'));
    } finally {
      busy.current = false;
      if (mounted.current) setFinding(false);
    }
  }

  const label = t(finding ? 'customer_location_searching' : 'customer_use_current_location');
  return (
    <View style={styles.card}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.body}>{t(profile ? 'agent_profile_location_hint' : 'customer_location_hint')}</Text>
      {isDeliveryLocation(value) && (
        <Text accessibilityLiveRegion="polite" style={styles.status}>
          {t(captured ? 'customer_location_captured' : profile ? 'agent_profile_location_saved' : 'customer_location_saved')}
          {accuracy !== undefined && captured ? ` · ${t('customer_location_accuracy', { metres: accuracy })}` : ''}
        </Text>
      )}
      <Pressable accessibilityRole="button" disabled={finding || disabled} style={styles.button} onPress={() => void capture()}>
        {finding ? <ActivityIndicator color="#1D4ED8" /> : <ActionIcon name="pin" />}
        <Text style={styles.buttonText}>{label}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 10, gap: 6, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 10 },
  title: { color: '#0F172A', fontWeight: '700' },
  body: { color: '#475569', fontSize: 13 },
  status: { color: '#065F46', fontWeight: '600', fontSize: 13 },
  button: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10, borderRadius: 8, backgroundColor: '#DBEAFE' },
  buttonText: { color: '#1D4ED8', flexShrink: 1, fontWeight: '700' },
});
