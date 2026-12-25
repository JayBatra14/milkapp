import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActionIcon, IconButton } from '../../src/components/ActionIcon';
import { agentProfileEditingEnabled, useAgent } from '../../src/hooks/useAgents';
import { AgentProfileEditSheet } from '../../src/components/AgentProfileEditSheet';
import { isDeliveryLocation } from '../../src/domain/customerLocation';
import { useLogout, useUsers } from '../../src/hooks/useAuth';
import { useSettings } from '../../src/hooks/useSettings';
import { useTranslation } from '../../src/i18n';
import { useAuthStore } from '../../src/store/authStore';
import { useAgentLanguageStore } from '../../src/store/uiStore';
import { openDialer, openMapSearch } from '../../src/utils/whatsapp';

const languages = [
  { value: 'en', label: 'English' },
  { value: 'hi', label: 'हिंदी' },
] as const;

export default function AgentProfileScreen() {
  const { t, language, text } = useTranslation();
  const [editing, setEditing] = useState(false);
  const user = useAuthStore((state) => state.user);
  const setAgentLanguage = useAgentLanguageStore((state) => state.setPreference);
  const { data: agent } = useAgent(user?.agentId ?? '');
  const users = useUsers();
  const settings = useSettings();
  const logout = useLogout();

  if (user?.role !== 'agent') return null;

  const ownerPhone = users.data?.find((account) => account.role === 'owner')?.phone || settings.data?.phone;
  const agentPhone = agent?.phone || user.phone;
  const location = agent?.location;

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('back')} style={styles.back} onPress={() => router.back()}>
          <Text style={styles.backText}>‹ {t('back')}</Text>
        </Pressable>
        <Text accessibilityRole="header" style={styles.title}>{t('profile')}</Text>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.card, styles.identity]}>
          <View style={styles.avatar}><ActionIcon name="profile" size={28} /></View>
          <View style={styles.grow}>
            <Text style={styles.name}>{text(agent?.name ?? user.name, agent?.nameHi)}</Text>
            <Text selectable={!!agentPhone} style={styles.secondary}>{agentPhone || t('phone_unavailable')}</Text>
            {!!agent?.area && <Text style={styles.secondary}>{text(agent.area, agent.areaHi)}</Text>}
          </View>
          {agentProfileEditingEnabled && agent?.isActive && !agent.isArchived &&
            <IconButton name="edit" label={t('edit_agent')} onPress={() => setEditing(true)} />}
          {isDeliveryLocation(location) && <IconButton name="pin" label={t('open_maps')} onPress={() => {
            const { latitude, longitude } = location;
            void openMapSearch(`${latitude},${longitude}`).catch(() => Alert.alert(t('error'), t('customer_map_failed')));
          }} />}
        </View>

        <View style={[styles.card, styles.shop]}>
          <View style={styles.grow}>
            <Text accessibilityRole="header" style={styles.heading}>{text(settings.data?.shopName) || t('shop_settings')}</Text>
            <Text style={styles.secondary}>{t('owner_phone')}</Text>
            <Text selectable={!!ownerPhone} style={styles.contact}>{ownerPhone || (users.isLoading || settings.isLoading ? t('loading') : t('phone_unavailable'))}</Text>
            {settings.isError && !settings.data && (
              <Pressable accessibilityRole="button" style={styles.back} onPress={() => void settings.refetch()}>
                <Text style={styles.backText}>{t('retry')}</Text>
              </Pressable>
            )}
          </View>
          <IconButton name="phone" label={t('call_owner')} disabled={!ownerPhone} onPress={() => { if (ownerPhone) openDialer(ownerPhone); }} />
        </View>

        <View style={styles.card}>
          <Text accessibilityRole="header" style={styles.heading}>{t('language_setting')}</Text>
          <View style={styles.languages}>
            {languages.map(({ value, label }) => (
              <Pressable
                key={value}
                accessibilityRole="radio"
                accessibilityState={{ checked: language === value }}
                style={[styles.language, language === value && styles.selectedLanguage]}
                onPress={() => setAgentLanguage(user.id, value)}
              >
                <Text style={[styles.languageText, language === value && styles.selectedText]}>{label}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('logout')}
          accessibilityState={{ busy: logout.isPending, disabled: logout.isPending }}
          disabled={logout.isPending}
          style={styles.logout}
          onPress={() => logout.mutate(undefined, {
            onError: (error) => Alert.alert(t('error'), error.message),
          })}
        >
          {logout.isPending ? <ActivityIndicator color="#B91C1C" /> : <Text style={styles.logoutText}>{t('logout')}</Text>}
        </Pressable>
      </ScrollView>
      {editing && agent && <AgentProfileEditSheet agent={agent} onClose={() => setEditing(false)} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 16, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  back: { minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center' },
  backText: { color: '#1D4ED8', fontWeight: '700' },
  title: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  content: { padding: 16, gap: 14 },
  card: { padding: 16, gap: 10, backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#E2E8F0' },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' },
  avatar: { width: 54, height: 54, borderRadius: 27, backgroundColor: '#DBEAFE', alignItems: 'center', justifyContent: 'center' },
  grow: { flex: 1, gap: 4 },
  name: { fontSize: 21, fontWeight: '800', color: '#172554' },
  secondary: { fontSize: 14, color: '#475569' },
  contact: { fontSize: 15, fontWeight: '600', color: '#0F172A' },
  heading: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
  shop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  languages: { flexDirection: 'row', gap: 8 },
  language: { flex: 1, minHeight: 44, padding: 8, borderRadius: 9, borderColor: '#CBD5E1', borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  selectedLanguage: { backgroundColor: '#DBEAFE', borderColor: '#93C5FD' },
  languageText: { color: '#475569', fontWeight: '600' },
  selectedText: { color: '#1E40AF', fontWeight: '800' },
  logout: { minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 10, borderColor: '#FECACA', borderWidth: 1, backgroundColor: '#FEF2F2' },
  logoutText: { color: '#B91C1C', fontSize: 15, fontWeight: '700' },
});
