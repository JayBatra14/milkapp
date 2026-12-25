import { StyleSheet, Text } from 'react-native';
import type { CustomerStatus } from '../domain/types';
import { useTranslation } from '../i18n';

export function CustomerStatusBadge({ status, onHoliday }: { status: CustomerStatus; onHoliday: boolean }) {
  const { t } = useTranslation();
  const stopped = status === 'stopped';
  return (
    <Text style={[styles.badge, stopped ? styles.stopped : onHoliday ? styles.holiday : styles.active]}>
      {t(stopped ? 'customer_stopped' : onHoliday ? 'customer_on_leave' : 'customer_active')}
    </Text>
  );
}

const styles = StyleSheet.create({
  badge: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12, overflow: 'hidden', fontSize: 11, fontWeight: '700' },
  active: { color: '#065F46', backgroundColor: '#D1FAE5' },
  stopped: { color: '#991B1B', backgroundColor: '#FEE2E2' },
  holiday: { color: '#92400E', backgroundColor: '#FEF3C7' },
});
