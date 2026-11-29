import React, { useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  Modal, TextInput, Alert, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useProducts, useCurrentPrices, useCreateProduct, useUpdateProduct, useSetProductPrice } from '../../../src/hooks/useProducts';
import { Product, ProductUnit } from '../../../src/domain/types';
import { formatINR, toPaise } from '../../../src/domain/money';
import { today } from '../../../src/domain/dates';
import { useTranslation } from '../../../src/i18n';

export default function OwnerProductsScreen() {
  const { t, language } = useTranslation();
  const { data: products = [], isLoading } = useProducts();
  const { data: currentPrices = [] } = useCurrentPrices();
  const { mutate: createProduct, isPending: creating } = useCreateProduct();
  const { mutate: updateProduct } = useUpdateProduct();
  const { mutate: setPrice, isPending: settingPrice } = useSetProductPrice();

  // Add Product modal
  const [addModalVisible, setAddModalVisible] = useState(false);
  const [nameEn, setNameEn] = useState('');
  const [nameHi, setNameHi] = useState('');
  const [unit, setUnit] = useState<ProductUnit>('litre');
  const [initialPriceRupees, setInitialPriceRupees] = useState('');

  // Edit Price modal
  const [priceModalVisible, setPriceModalVisible] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [newPriceRupees, setNewPriceRupees] = useState('');

  const priceMap = new Map(currentPrices.map((cp) => [cp.productId, cp.pricePaise]));

  function handleAddProduct() {
    if (!nameEn.trim() || !nameHi.trim() || !initialPriceRupees) {
      Alert.alert('Required', 'Please fill English name, Hindi name and initial price.');
      return;
    }
    createProduct(
      {
        nameEn: nameEn.trim(),
        nameHi: nameHi.trim(),
        unit,
        isAvailable: true,
      },
      {
        onSuccess: (newProd) => {
          setPrice({
            productId: newProd.id,
            pricePaise: toPaise(parseFloat(initialPriceRupees)),
            effectiveFrom: today(),
          });
          setAddModalVisible(false);
          setNameEn('');
          setNameHi('');
          setInitialPriceRupees('');
        },
      },
    );
  }

  function handleSaveNewPrice() {
    if (!selectedProduct || !newPriceRupees) return;
    setPrice(
      {
        productId: selectedProduct.id,
        pricePaise: toPaise(parseFloat(newPriceRupees)),
        effectiveFrom: today(),
      },
      {
        onSuccess: () => {
          setPriceModalVisible(false);
          setSelectedProduct(null);
          setNewPriceRupees('');
          Alert.alert('Price Updated', 'New price takes effect from today. Past orders keep historical price.');
        },
      },
    );
  }

  function toggleAvailability(p: Product) {
    updateProduct({
      id: p.id,
      patch: { isAvailable: !p.isAvailable },
    });
  }

  return (
    <SafeAreaView style={styles.safe}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()} style={{ width: 60 }}>
          <Text style={styles.backBtnText}>← {t('back')}</Text>
        </TouchableOpacity>
        <Text style={styles.title}>{t('products_title')}</Text>
        <TouchableOpacity style={styles.addBtn} onPress={() => setAddModalVisible(true)}>
          <Text style={styles.addBtnText}>+ {t('add')}</Text>
        </TouchableOpacity>
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#2563EB" />
        </View>
      ) : (
        <FlatList
          data={products}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => {
            const currentPricePaise = priceMap.get(item.id) ?? 0;
            const displayName = language === 'hi' ? item.nameHi : item.nameEn;
            const altName = language === 'hi' ? item.nameEn : item.nameHi;

            return (
              <View style={[styles.card, !item.isAvailable && styles.cardUnavailable]}>
                <View style={styles.cardHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.productName}>{displayName}</Text>
                    <Text style={styles.altName}>{altName} • per {item.unit}</Text>
                    <Text style={styles.price}>{formatINR(currentPricePaise)} / {item.unit}</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 8 }}>
                    <TouchableOpacity
                      style={[styles.availBadge, { backgroundColor: item.isAvailable ? '#D1FAE5' : '#FEE2E2' }]}
                      onPress={() => toggleAvailability(item)}
                    >
                      <Text style={{ fontSize: 11, fontWeight: '700', color: item.isAvailable ? '#065F46' : '#991B1B' }}>
                        {item.isAvailable ? 'IN STOCK' : 'OUT OF STOCK'}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.changePriceBtn}
                      onPress={() => {
                        setSelectedProduct(item);
                        setNewPriceRupees((currentPricePaise / 100).toString());
                        setPriceModalVisible(true);
                      }}
                    >
                      <Text style={styles.changePriceBtnText}>Update Price</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            );
          }}
        />
      )}

      {/* Add Product Modal */}
      <Modal visible={addModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>{t('add_product')}</Text>

            <Text style={styles.label}>{t('product_name_en')}</Text>
            <TextInput style={styles.input} placeholder="e.g. Buffalo Milk" value={nameEn} onChangeText={setNameEn} />

            <Text style={styles.label}>{t('product_name_hi')}</Text>
            <TextInput style={styles.input} placeholder="e.g. भैंस का दूध" value={nameHi} onChangeText={setNameHi} />

            <Text style={styles.label}>{t('product_unit')}</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {(['litre', 'kg', 'packet', 'piece'] as ProductUnit[]).map((u) => (
                <TouchableOpacity
                  key={u}
                  style={[styles.unitChip, unit === u && styles.unitChipActive]}
                  onPress={() => setUnit(u)}
                >
                  <Text style={[styles.unitChipText, unit === u && styles.unitChipTextActive]}>{u}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>{t('product_price')}</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. 70"
              keyboardType="numeric"
              value={initialPriceRupees}
              onChangeText={setInitialPriceRupees}
            />

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 20 }}>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: '#E2E8F0' }]} onPress={() => setAddModalVisible(false)}>
                <Text style={{ fontWeight: '600', color: '#334155' }}>{t('cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: '#2563EB' }]} onPress={handleAddProduct} disabled={creating}>
                {creating ? <ActivityIndicator color="#fff" /> : <Text style={{ fontWeight: '700', color: '#fff' }}>{t('save')}</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Update Price Modal */}
      <Modal visible={priceModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Change Price: {selectedProduct?.nameEn}</Text>
            <Text style={{ fontSize: 13, color: '#64748B', marginBottom: 12 }}>
              Changes take effect from today. Past delivered orders retain historical prices.
            </Text>

            <Text style={styles.label}>New Price (Rs per {selectedProduct?.unit}):</Text>
            <TextInput
              style={styles.input}
              keyboardType="numeric"
              value={newPriceRupees}
              onChangeText={setNewPriceRupees}
            />

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 20 }}>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: '#E2E8F0' }]} onPress={() => setPriceModalVisible(false)}>
                <Text style={{ fontWeight: '600', color: '#334155' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: '#2563EB' }]} onPress={handleSaveNewPrice} disabled={settingPrice}>
                {settingPrice ? <ActivityIndicator color="#fff" /> : <Text style={{ fontWeight: '700', color: '#fff' }}>Save Price</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
    backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16,
    borderWidth: 1, borderColor: '#E2E8F0',
  },
  cardUnavailable: { opacity: 0.6 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  productName: { fontSize: 17, fontWeight: '700', color: '#0F172A' },
  altName: { fontSize: 13, color: '#64748B', marginTop: 2 },
  price: { fontSize: 16, fontWeight: '800', color: '#2563EB', marginTop: 6 },
  availBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  changePriceBtn: { backgroundColor: '#EFF6FF', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: '#BFDBFE' },
  changePriceBtnText: { fontSize: 12, color: '#1E40AF', fontWeight: '700' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20 },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#0F172A', marginBottom: 14 },
  label: { fontSize: 13, fontWeight: '600', color: '#475569', marginTop: 10, marginBottom: 4 },
  input: {
    borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10,
    padding: 10, fontSize: 14, backgroundColor: '#F8FAFC',
  },
  unitChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: '#CBD5E1' },
  unitChipActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  unitChipText: { fontSize: 13, color: '#475569' },
  unitChipTextActive: { color: '#fff', fontWeight: '700' },
  modalBtn: { flex: 1, paddingVertical: 14, borderRadius: 10, alignItems: 'center' },
});
