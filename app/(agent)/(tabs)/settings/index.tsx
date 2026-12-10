import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, Alert, TextInput, ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { IS_MOCK } from '../../../../src/data';
import { useLogout } from '../../../../src/hooks/useAuth';
import { useDemoTools } from '../../../../src/hooks/useDemoTools';
import { addDays, today } from '../../../../src/domain/dates';
import { useTranslation } from '../../../../src/i18n';

export default function AgentSettingsScreen() {
  const { t } = useTranslation();
  const { mutate: logout } = useLogout();
  const { resetDemo, generateOrders } = useDemoTools();
  const [targetDate, setTargetDate] = useState(addDays(today(), 1));

  async function handleReset() {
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
    try {
      const count = await generateOrders.mutateAsync(targetDate.trim());
      Alert.alert('Fast-Forward Complete', `Generated/loaded ${count} orders for ${targetDate}`);
    } catch (e: any) {
      Alert.alert('Error', e.message);
    }
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.title}>{t('settings_title')}</Text>
      </View>

      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>🛠️ {t(IS_MOCK ? 'demo_tools' : 'settings_title')}</Text>

          <TouchableOpacity
            style={styles.btn}
            onPress={() => logout()}
          >
            <Text style={styles.btnText}>🔄 {t(IS_MOCK ? 'switch_role' : 'logout')}</Text>
          </TouchableOpacity>

          {IS_MOCK && (<>
          <View style={styles.divider} />

          <Text style={styles.fieldLabel}>⚡ {t('fast_forward')}</Text>
          <View style={styles.row}>
            <TextInput
              style={[styles.input, { flex: 1 }]}
              value={targetDate}
              onChangeText={setTargetDate}
              placeholder="YYYY-MM-DD"
            />
            <TouchableOpacity style={styles.actionBtn} onPress={handleFastForward}>
              <Text style={styles.actionBtnText}>Generate</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.divider} />

          <TouchableOpacity style={[styles.btn, styles.dangerBtn]} onPress={handleReset}>
            <Text style={[styles.btnText, styles.dangerText]}>⚠️ {t('reset_data')}</Text>
          </TouchableOpacity>
          </>)}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 },
  title: { fontSize: 24, fontWeight: '800', color: '#0F172A' },
  container: { padding: 20 },
  card: {
    backgroundColor: '#FFFFFF', borderRadius: 14, padding: 18,
    borderWidth: 1, borderColor: '#E2E8F0',
  },
  cardTitle: { fontSize: 17, fontWeight: '700', color: '#0F172A', marginBottom: 16 },
  btn: {
    backgroundColor: '#F8FAFC', padding: 16, borderRadius: 10,
    borderWidth: 1, borderColor: '#E2E8F0', alignItems: 'center',
  },
  btnText: { fontSize: 15, fontWeight: '600', color: '#1E293B' },
  dangerBtn: { borderColor: '#FCA5A5', backgroundColor: '#FEF2F2' },
  dangerText: { color: '#DC2626' },
  divider: { height: 1, backgroundColor: '#E2E8F0', marginVertical: 16 },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: '#475569', marginBottom: 8 },
  row: { flexDirection: 'row', gap: 10 },
  input: {
    borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10,
    padding: 10, fontSize: 14, backgroundColor: '#F8FAFC',
  },
  actionBtn: {
    backgroundColor: '#2563EB', paddingHorizontal: 16, justifyContent: 'center',
    borderRadius: 10,
  },
  actionBtnText: { color: '#fff', fontWeight: '600', fontSize: 14 },
});
