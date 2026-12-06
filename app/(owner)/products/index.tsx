import { useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { IconButton } from '../../../src/components/ActionIcon';
import { DeliverySheet } from '../../../src/components/DeliverySheets';
import { useProducts, useCurrentPrices, useCreateProduct, useUpdateProduct, useDeleteProduct } from '../../../src/hooks/useProducts';
import { Product, ProductUnit } from '../../../src/domain/types';
import { formatINR, toPaise } from '../../../src/domain/money';
import { today } from '../../../src/domain/dates';
import { useTranslation } from '../../../src/i18n';

const units: ProductUnit[] = ['litre', 'kg', 'packet', 'piece'];

export default function OwnerProductsScreen() {
  const { t, language } = useTranslation();
  const products = useProducts();
  const prices = useCurrentPrices();
  const create = useCreateProduct();
  const update = useUpdateProduct();
  const remove = useDeleteProduct();
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Product | 'new' | null>(null);
  const [nameEn, setNameEn] = useState('');
  const [nameHi, setNameHi] = useState('');
  const [unit, setUnit] = useState<ProductUnit>('litre');
  const [priceRupees, setPriceRupees] = useState('');
  const originalPrice = useRef<number | undefined>(undefined);
  const priceMap = new Map(prices.data?.map((price) => [price.productId, price.pricePaise]));
  const term = search.trim().toLowerCase();
  const visible = (products.data ?? []).filter((product) => !product.isArchived &&
    (product.nameEn.toLowerCase().includes(term) || product.nameHi.toLowerCase().includes(term)));
  const saving = create.isPending || update.isPending;

  function showEditor(product: Product | 'new') {
    const current = product === 'new' ? undefined : priceMap.get(product.id);
    originalPrice.current = current;
    setNameEn(product === 'new' ? '' : product.nameEn);
    setNameHi(product === 'new' ? '' : product.nameHi);
    setUnit(product === 'new' ? 'litre' : product.unit);
    setPriceRupees(current === undefined ? '' : String(current / 100));
    setEditing(product);
  }

  function handleError(error: Error) {
    Alert.alert(t('error'), error.message);
  }

  function save() {
    if (!editing || saving) return;
    const enteredPrice = priceRupees.trim().replace(',', '.');
    const pricePaise = toPaise(Number(enteredPrice));
    if (!nameEn.trim() || !nameHi.trim() || !/^\d+(?:\.\d{1,2})?$/.test(enteredPrice) || !Number.isSafeInteger(pricePaise)) {
      Alert.alert(t('error'), t('product_required'));
      return;
    }
    const fields = { nameEn: nameEn.trim(), nameHi: nameHi.trim() };
    const price = { pricePaise, effectiveFrom: today() };
    const options = { onSuccess: () => setEditing(null), onError: handleError };
    if (editing === 'new') create.mutate({ data: { ...fields, unit, isAvailable: true }, price }, options);
    else update.mutate({ id: editing.id, patch: fields, price: pricePaise === originalPrice.current ? undefined : price }, options);
  }

  function deleteProduct(product: Product) {
    Alert.alert(t('delete_product'), t('delete_product_confirm', { name: language === 'hi' ? product.nameHi : product.nameEn }), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('delete'), style: 'destructive', onPress: () => remove.mutate(product.id, { onError: handleError }) },
    ]);
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.topBar}>
        <Pressable accessibilityRole="button" onPress={() => router.back()}><Text style={styles.backBtnText}>‹ {t('back')}</Text></Pressable>
        <Text accessibilityRole="header" style={styles.title}>{t('products_title')}</Text>
        <Pressable accessibilityRole="button" style={styles.addBtn} onPress={() => showEditor('new')}>
          <Text style={styles.addBtnText}>+ {t('add')}</Text>
        </Pressable>
      </View>
      <TextInput accessibilityLabel={t('search_products')} placeholder={t('search_products')} placeholderTextColor="#64748B"
        style={[styles.input, styles.search]} autoCorrect={false} value={search} onChangeText={setSearch} returnKeyType="search" />

      {products.isLoading || prices.isLoading ? (
        <View style={styles.center}><ActivityIndicator size="large" color="#2563EB" /></View>
      ) : (products.isError && !products.data) || (prices.isError && !prices.data) ? (
        <Pressable style={styles.action} onPress={() => void Promise.all([products.refetch(), prices.refetch()])}>
          <Text style={styles.empty}>{t('retry')}</Text>
        </Pressable>
      ) : (
        <FlatList
          data={visible}
          keyExtractor={(product) => product.id}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={<Text style={styles.empty}>{t('no_matching_products')}</Text>}
          renderItem={({ item }) => {
            const current = priceMap.get(item.id);
            const productName = language === 'hi' ? item.nameHi : item.nameEn;
            return (
              <View style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={styles.details}>
                    <Text style={styles.productName}>{productName}</Text>
                    <Text style={styles.altName}>{language === 'hi' ? item.nameEn : item.nameHi}</Text>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    style={[styles.availBadge, { backgroundColor: item.isAvailable ? '#D1FAE5' : '#FEE2E2', alignSelf: 'flex-start' }]}
                    onPress={() => update.mutate({ id: item.id, patch: { isAvailable: !item.isAvailable } }, { onError: handleError })}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '700', color: item.isAvailable ? '#065F46' : '#991B1B' }}>
                      {t(item.isAvailable ? 'product_available' : 'product_unavailable')}
                    </Text>
                  </Pressable>
                </View>
                <View style={styles.cardFooter}>
                  <Text style={styles.price}>{current === undefined ? t('price_unavailable') : `${formatINR(current)} / ${t(`unit_${item.unit}`)}`}</Text>
                  <View style={styles.actions}>
                    <IconButton name="edit" label={`${t('edit_product')} · ${productName}`} onPress={() => showEditor(item)} />
                    <IconButton name="delete" tone="danger" label={`${t('delete_product')} · ${productName}`} disabled={remove.isPending} onPress={() => deleteProduct(item)} />
                  </View>
                </View>
              </View>
            );
          }}
        />
      )}

      {editing && (
        <DeliverySheet title={t(editing === 'new' ? 'add_product' : 'edit_product')} onClose={() => { if (!saving) setEditing(null); }}>
          <Text style={styles.label}>{t('product_name_en')}</Text>
          <TextInput accessibilityLabel={t('product_name_en')} style={styles.input} value={nameEn} onChangeText={setNameEn} editable={!saving} />
          <Text style={styles.label}>{t('product_name_hi')}</Text>
          <TextInput accessibilityLabel={t('product_name_hi')} style={styles.input} value={nameHi} onChangeText={setNameHi} editable={!saving} />
          {editing === 'new' && (
            <>
              <Text style={styles.label}>{t('product_unit')}</Text>
              <View style={styles.unitRow}>
                {units.map((value) => (
                  <Pressable key={value} accessibilityRole="radio" accessibilityState={{ checked: value === unit }}
                    style={[styles.unitChip, value === unit && styles.selected]} disabled={saving} onPress={() => setUnit(value)}>
                    <Text style={styles.label}>{t(`unit_${value}`)}</Text>
                  </Pressable>
                ))}
              </View>
            </>
          )}
          <Text style={styles.label}>{t('product_price')}</Text>
          <TextInput accessibilityLabel={t('product_price')} style={styles.input} keyboardType="decimal-pad"
            value={priceRupees} onChangeText={setPriceRupees} editable={!saving} />
          <Pressable accessibilityRole="button" style={[styles.save, saving && styles.disabled]} disabled={saving} onPress={save}>
            {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.addBtnText}>{t('save')}</Text>}
          </Pressable>
        </DeliverySheet>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F8FAFC' },
  topBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12, backgroundColor: '#FFFFFF',
    borderBottomWidth: 1, borderBottomColor: '#E2E8F0',
  },
  backBtnText: { fontSize: 16, color: '#2563EB', fontWeight: '600' },
  title: { fontSize: 18, fontWeight: '700', color: '#0F172A' },
  addBtn: { backgroundColor: '#2563EB', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  addBtnText: { color: '#fff', fontWeight: '600', fontSize: 13 },
  list: { padding: 16, gap: 12 },
  card: {
    backgroundColor: '#FFFFFF', borderRadius: 14, paddingHorizontal: 12, paddingTop: 12, paddingBottom: 8,
    borderWidth: 1, borderColor: '#E2E8F0',
  },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  details: { flex: 1 },
  productName: { fontSize: 17, fontWeight: '700', color: '#0F172A' },
  altName: { fontSize: 13, color: '#64748B', marginTop: 2 },
  cardFooter: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8, paddingTop: 4, borderTopWidth: 1, borderTopColor: '#E2E8F0' },
  price: { flex: 1, fontSize: 16, fontWeight: '800', color: '#1E40AF' },
  availBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },

  search: { margin: 16, marginBottom: 0 },
  empty: { color: '#475569', textAlign: 'center', padding: 16 },
  actions: { flexDirection: 'row', gap: 2 },
  action: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 6 },
  label: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  input: { minHeight: 44, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 9, padding: 10, color: '#0F172A' },
  unitRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  unitChip: { minHeight: 40, justifyContent: 'center', borderRadius: 9, borderWidth: 1, borderColor: '#CBD5E1', paddingHorizontal: 10 },
  selected: { backgroundColor: '#DBEAFE', borderColor: '#2563EB' },
  save: { minHeight: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: '#2563EB', borderRadius: 9 },
  disabled: { opacity: 0.5 },
});
