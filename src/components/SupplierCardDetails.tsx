import { StyleSheet, Text, View } from 'react-native';
import { formatINR } from '../domain/money';
import type { Supplier } from '../domain/suppliers';
import { useTranslation } from '../i18n';
import { ActionIcon } from './ActionIcon';

export function SupplierIdentity({ supplier, showPhone = false }: { supplier: Supplier; showPhone?: boolean }) {
  const { t, text } = useTranslation();
  return (
    <View style={styles.identity}>
      <View style={styles.icon}><ActionIcon name="supplier" size={21} /></View>
      <View style={styles.nameBlock}>
        <Text style={styles.name}>{text(supplier.name)}</Text>
        <Text style={styles.detail}>{supplier.code}{showPhone && supplier.phone ? ` · ${supplier.phone}` : ''}</Text>
        {!!supplier.archived && <Text style={styles.detail}>{t('supplier_archived')}</Text>}
      </View>
    </View>
  );
}

export function SupplierBalanceBadge({ owedPaise, creditPaise }: { owedPaise: number; creditPaise: number }) {
  const { t } = useTranslation();
  const tone = creditPaise > 0 ? '#065F46' : owedPaise > 0 ? '#991B1B' : '#334155';
  const backgroundColor = creditPaise > 0 ? '#ECFDF5' : owedPaise > 0 ? '#FEF2F2' : '#F1F5F9';
  return (
    <View style={[styles.balance, { backgroundColor }]}>
      <Text style={[styles.balanceLabel, { color: tone }]}>
        {t(creditPaise > 0 ? 'supplier_credit' : owedPaise > 0 ? 'supplier_owed' : 'supplier_settled')}
      </Text>
      <Text style={[styles.balanceValue, { color: tone }]}>{formatINR(creditPaise || owedPaise)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  identity: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 9 },
  icon: { width: 37, height: 37, alignItems: 'center', justifyContent: 'center', borderRadius: 11, backgroundColor: '#EFF6FF' },
  nameBlock: { flex: 1, gap: 2 },
  name: { color: '#0F172A', fontSize: 15, fontWeight: '800' },
  detail: { color: '#475569', fontSize: 12 },
  balance: { minWidth: 96, maxWidth: '49%', borderRadius: 9, paddingHorizontal: 9, paddingVertical: 7, alignItems: 'flex-end', gap: 2 },
  balanceLabel: { fontSize: 12, textAlign: 'right' },
  balanceValue: { fontSize: 14, fontWeight: '800', textAlign: 'right', fontVariant: ['tabular-nums'] },
});
