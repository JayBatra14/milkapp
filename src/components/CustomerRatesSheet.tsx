import { useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { Customer, Product } from '../domain/types';
import { formatINR, toPaise } from '../domain/money';
import { useCustomerRates, useSetCustomerRate } from '../hooks/useCustomerRates';
import { useCurrentPrices } from '../hooks/useProducts';
import { useTranslation } from '../i18n';
import { DeliverySheet } from './DeliverySheets';

export function CustomerRatesSheet({ customer, products, onClose }: { customer: Customer; products: Product[]; onClose: () => void }) {
  const { t, language } = useTranslation();
  const rates = useCustomerRates(customer.id);
  const catalog = useCurrentPrices();
  const save = useSetCustomerRate(customer.id);
  const saving = useRef(false);
  const [draft, setDraft] = useState<{ productId: string; text: string }>();
  const rateMap = new Map(rates.data?.map((rate) => [rate.productId, rate.pricePaise]));
  const catalogMap = new Map(catalog.data?.map((rate) => [rate.productId, rate.pricePaise]));
  const available = products.filter((product) => !product.isArchived);

  async function persist() {
    if (!draft || saving.current) return;
    const text = draft.text.trim().replace(',', '.');
    const amount = text ? toPaise(Number(text)) : null;
    if (amount !== null && (!/^\d+(\.\d{1,2})?$/.test(text) || !Number.isSafeInteger(amount))) {
      Alert.alert(t('error'), t('customer_rate_invalid'));
      return;
    }
    saving.current = true;
    try {
      await save.mutateAsync({ productId: draft.productId, pricePaise: amount });
      setDraft(undefined);
    } catch (error) {
      Alert.alert(t('error'), error instanceof Error ? error.message : t('retry'));
    } finally {
      saving.current = false;
    }
  }

  return (
    <DeliverySheet title={t('customer_rates')} onClose={() => { if (!saving.current) onClose(); }}>
      <Text style={styles.name}>{customer.name}</Text>
      <Text style={styles.meta}>{t('customer_rates_hint')}</Text>
      {rates.isLoading || catalog.isLoading ? <ActivityIndicator color="#2563EB" /> : rates.isError || catalog.isError ? (
        <Pressable accessibilityRole="button" onPress={() => void Promise.all([rates.refetch(), catalog.refetch()])}>
          <Text style={styles.link}>{t('error')} · {t('retry')}</Text>
        </Pressable>
      ) : available.length ? available.map((product) => {
        const name = language === 'hi' ? product.nameHi : product.nameEn;
        const current = rateMap.get(product.id);
        const fallback = catalogMap.get(product.id);
        return (
          <View key={product.id} style={styles.product}>
            <Pressable disabled={save.isPending} accessibilityRole="button" accessibilityLabel={`${t('edit')} · ${name}`}
              style={styles.row} onPress={() => setDraft({ productId: product.id, text: current != null ? (current / 100).toFixed(2) : '' })}>
              <View style={styles.grow}>
                <Text style={styles.name}>{name}</Text>
                <Text style={styles.meta}>{t('catalog_rate')} · {fallback === undefined ? '-' : formatINR(fallback)} / {t(`unit_${product.unit}`)}</Text>
              </View>
              <Text style={styles.link}>{current == null ? t('edit') : formatINR(current)}</Text>
            </Pressable>
            {draft?.productId === product.id && (
              <View style={styles.row}>
                <TextInput accessibilityLabel={t('customer_rate')} style={styles.input} placeholder={t('catalog_rate')}
                  keyboardType="decimal-pad" editable={!save.isPending} value={draft.text}
                  onChangeText={(text) => setDraft({ productId: product.id, text })} />
                <Pressable accessibilityRole="button" style={styles.save} disabled={save.isPending} onPress={() => void persist()}>
                  {save.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>{t('save')}</Text>}
                </Pressable>
              </View>
            )}
          </View>
        );
      }) : <Text style={styles.meta}>{t('empty_state')}</Text>}
    </DeliverySheet>
  );
}

const styles = StyleSheet.create({
  name: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  meta: { fontSize: 13, color: '#475569' },
  link: { color: '#1D4ED8', fontWeight: '700' },
  product: { borderTopWidth: 1, borderColor: '#E2E8F0', gap: 6 },
  row: { flexDirection: 'row', gap: 8, minHeight: 44, alignItems: 'center', justifyContent: 'space-between' },
  grow: { flex: 1 },
  input: { flex: 1, minHeight: 44, borderWidth: 1, borderColor: '#94A3B8', borderRadius: 8, paddingHorizontal: 10, color: '#0F172A' },
  save: { minHeight: 44, justifyContent: 'center', backgroundColor: '#1D4ED8', borderRadius: 8, paddingHorizontal: 12 },
  saveText: { color: '#fff', fontWeight: '700' },
});
