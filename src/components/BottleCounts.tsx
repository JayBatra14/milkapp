import { StyleSheet, Text, View } from 'react-native';
import { emptyBottleBalance, type BottleBalance } from '../domain/bottles';
import { useTranslation } from '../i18n';

export function BottleCounts({ balance = emptyBottleBalance }: { balance?: BottleBalance }) {
  const { t } = useTranslation();
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{t('bottles_given')} <Text style={styles.value}>{balance.given}</Text></Text>
      <Text style={[styles.label, balance.pending > 0 && styles.pending]}>
        {t('bottles_pending')} <Text style={styles.value}>{balance.pending}</Text>
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 4 },
  label: { color: '#475569', fontSize: 13 },
  pending: { color: '#92400E' },
  value: { fontWeight: '800', fontVariant: ['tabular-nums'] },
});
