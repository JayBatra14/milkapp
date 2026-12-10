import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, Switch, Alert,
} from 'react-native';
import { router } from 'expo-router';
import { Calendar } from 'react-native-calendars';
import { DeliverySheet } from '../../../../src/components/DeliverySheets';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSettings, useUpdateSettings } from '../../../../src/hooks/useSettings';
import { IS_MOCK } from '../../../../src/data';
import { useLogout } from '../../../../src/hooks/useAuth';
import { useDemoTools } from '../../../../src/hooks/useDemoTools';
import { addDays, formatDate, today } from '../../../../src/domain/dates';
import { useTranslation } from '../../../../src/i18n';

export default function OwnerSettingsScreen() {
  const { t, language } = useTranslation();
  const { data: settings } = useSettings();
  const { mutate: updateSettings } = useUpdateSettings();
  const { mutate: logout } = useLogout();
  const { resetDemo, generateOrders } = useDemoTools();

  const [shopName, setShopName] = useState(settings?.shopName ?? 'Shree Dairy');
  const [upiId, setUpiId] = useState(settings?.upiId ?? 'shreedairy@upi');
  const [cutoffTime, setCutoffTime] = useState(settings?.deliveryCutoffTime ?? '12:00');
  const [agentsCanChangeQty, setAgentsCanChangeQty] = useState(settings?.agentsCanChangeQty ?? true);
  const [targetDate, setTargetDate] = useState(addDays(today(), 1));
  const [datePickerOpen, setDatePickerOpen] = useState(false);

  function handleSaveShopSettings() {
    updateSettings(
      {
        shopName: shopName.trim(),
        upiId: upiId.trim(),
        deliveryCutoffTime: cutoffTime.trim(),
        agentsCanChangeQty,
      },
      {
        onSuccess: () => Alert.alert('Saved', 'Shop settings updated successfully!'),
      },
    );
  }

  function handleToggleLanguage(lang: 'en' | 'hi') {
    updateSettings({ language: lang });
  }

  async function handleResetData() {
    Alert.alert(t('reset_data'), t('reset_confirm'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('reset_data'),
        style: 'destructive',
        onPress: async () => {
          try {
            await resetDemo.mutateAsync();
            logout();
          } catch (error) {
            Alert.alert('Unable to reset demo data', error instanceof Error ? error.message : 'Please try again.');
          }
        },
      },
    ]);
  }

  async function handleFastForward() {
    const date = targetDate;
    try {
      const count = await generateOrders.mutateAsync(date);
      Alert.alert(t('generation_complete'), t('orders_synced', { count, date: formatDate(date) }), [
        { text: t('view_delivery_date'), onPress: () => router.push({ pathname: '/(owner)/calendar', params: { date } }) },
        { text: 'OK', style: 'cancel' },
      ]);
    } catch (error) {
      Alert.alert(t('error'), error instanceof Error ? error.message : undefined);
    }
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safe}>
      {/* Top Header */}
      <View style={styles.header}>
        <Text style={styles.title}>{t('settings_title')}</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Language Selection Card */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>🌐 {t('language_setting')}</Text>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
            <TouchableOpacity
              style={[styles.langBtn, language === 'en' && styles.langBtnActive]}
              onPress={() => handleToggleLanguage('en')}
            >
              <Text style={[styles.langBtnText, language === 'en' && styles.langBtnTextActive]}>
                English
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.langBtn, language === 'hi' && styles.langBtnActive]}
              onPress={() => handleToggleLanguage('hi')}
            >
              <Text style={[styles.langBtnText, language === 'hi' && styles.langBtnTextActive]}>
                हिंदी (Hindi)
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Shop Settings Card */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>🏪 {t('shop_settings')}</Text>

          <Text style={styles.label}>Shop Name:</Text>
          <TextInput style={styles.input} value={shopName} onChangeText={setShopName} />

          <Text style={styles.label}>UPI ID (for Bill QR Code & Payments):</Text>
          <TextInput style={styles.input} value={upiId} onChangeText={setUpiId} />

          <Text style={styles.label}>{t('cutoff_time')}:</Text>
          <TextInput style={styles.input} value={cutoffTime} onChangeText={setCutoffTime} placeholder="HH:MM" />
          <Text style={styles.switchSub}>{t('cutoff_time_help')}</Text>

          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.switchLabel}>{t('agents_can_change_qty')}</Text>
              <Text style={styles.switchSub}>Allow agents to adjust item quantity during delivery</Text>
            </View>
            <Switch
              value={agentsCanChangeQty}
              onValueChange={setAgentsCanChangeQty}
              trackColor={{ true: '#2563EB', false: '#CBD5E1' }}
            />
          </View>

          <TouchableOpacity style={styles.saveBtn} onPress={handleSaveShopSettings}>
            <Text style={styles.saveBtnText}>{t('save')}</Text>
          </TouchableOpacity>
        </View>

        {/* Demo Tools Card */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>🛠️ {t(IS_MOCK ? 'demo_tools' : 'settings_title')}</Text>

          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => logout()}
          >
            <Text style={styles.actionBtnText}>🔄 {t(IS_MOCK ? 'switch_role' : 'logout')}</Text>
          </TouchableOpacity>

          <View style={styles.divider} />

          <Text style={styles.label}>⚡ {t('fast_forward')}:</Text>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
            <TouchableOpacity accessibilityRole="button" style={[styles.input, { flex: 1 }]}
              disabled={generateOrders.isPending} onPress={() => setDatePickerOpen(true)}>
              <Text>{formatDate(targetDate)}</Text>
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button" style={styles.ffBtn} disabled={generateOrders.isPending} onPress={handleFastForward}>
              <Text style={styles.ffBtnText}>{t(generateOrders.isPending ? 'loading' : 'generate_orders_button')}</Text>
            </TouchableOpacity>
          </View>

          {IS_MOCK && (<>
          <View style={styles.divider} />

          <TouchableOpacity style={[styles.actionBtn, styles.dangerBtn]} onPress={handleResetData}>
            <Text style={[styles.actionBtnText, styles.dangerText]}>⚠️ {t('reset_data')}</Text>
          </TouchableOpacity>
          </>)}
        </View>
      </ScrollView>
      {datePickerOpen && (
        <DeliverySheet title={t('fast_forward')} onClose={() => setDatePickerOpen(false)}>
          <Calendar
            current={targetDate}
            markedDates={{ [targetDate]: { selected: true, selectedColor: '#2563EB' } }}
            onDayPress={({ dateString }) => {
              setTargetDate(dateString);
              setDatePickerOpen(false);
            }}
          />
        </DeliverySheet>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F8FAFC' },
  header: {
    paddingHorizontal: 20, paddingTop: 12, paddingBottom: 10,
    backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#E2E8F0',
  },
  title: { fontSize: 22, fontWeight: '800', color: '#0F172A' },
  scroll: { padding: 16, gap: 14 },
  card: {
    backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16,
    borderWidth: 1, borderColor: '#E2E8F0',
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#0F172A', marginBottom: 6 },
  langBtn: {
    flex: 1, paddingVertical: 10, borderRadius: 10, borderWidth: 1,
    borderColor: '#CBD5E1', alignItems: 'center', backgroundColor: '#F8FAFC',
  },
  langBtnActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  langBtnText: { fontSize: 14, fontWeight: '600', color: '#475569' },
  langBtnTextActive: { color: '#FFFFFF' },
  label: { fontSize: 13, fontWeight: '600', color: '#475569', marginTop: 10, marginBottom: 4 },
  input: {
    borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10,
    padding: 10, fontSize: 14, backgroundColor: '#F8FAFC', color: '#0F172A',
  },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14 },
  switchLabel: { fontSize: 14, fontWeight: '600', color: '#0F172A' },
  switchSub: { fontSize: 12, color: '#64748B', marginTop: 2 },
  saveBtn: { backgroundColor: '#2563EB', borderRadius: 10, paddingVertical: 12, alignItems: 'center', marginTop: 16 },
  saveBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  actionBtn: {
    backgroundColor: '#F8FAFC', padding: 14, borderRadius: 10,
    borderWidth: 1, borderColor: '#E2E8F0', alignItems: 'center',
  },
  actionBtnText: { fontSize: 14, fontWeight: '600', color: '#1E293B' },
  dangerBtn: { borderColor: '#FCA5A5', backgroundColor: '#FEF2F2' },
  dangerText: { color: '#DC2626' },
  divider: { height: 1, backgroundColor: '#E2E8F0', marginVertical: 14 },
  ffBtn: { backgroundColor: '#2563EB', paddingHorizontal: 16, justifyContent: 'center', borderRadius: 10 },
  ffBtnText: { color: '#fff', fontWeight: '600', fontSize: 13 },
});
