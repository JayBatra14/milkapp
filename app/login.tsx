import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, FlatList,
  Modal, ActivityIndicator, TextInput, ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUsers, useLogin } from '../src/hooks/useAuth';
import { User } from '../src/domain/types';
import { IS_MOCK } from '../src/data';
import { useTranslation } from '../src/i18n';

const COLORS = {
  primary: '#2563EB',
  secondary: '#10B981',
  bg: '#F0F4FF',
  card: '#FFFFFF',
  text: '#111827',
  textMuted: '#6B7280',
  border: '#E5E7EB',
  badge: '#FEF3C7',
  badgeText: '#92400E',
};

export default function LoginScreen() {
  return IS_MOCK ? <DemoLogin /> : <EmailLogin />;
}

function EmailLogin() {
  const { t } = useTranslation();
  const login = useLogin();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  function submit() {
    if (email.trim() && password && !login.isPending) login.mutate({ email, password });
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <Text style={styles.logo}>🥛</Text>
          <Text accessibilityRole="header" style={styles.title}>{t('app_name')}</Text>
        </View>
        <View style={styles.buttons}>
          <TextInput accessibilityLabel={t('login_email')} placeholder={t('login_email')} placeholderTextColor="#64748B"
            style={styles.emailInput} value={email} onChangeText={setEmail} autoCapitalize="none"
            autoCorrect={false} autoComplete="email" keyboardType="email-address" editable={!login.isPending} />
          <TextInput accessibilityLabel={t('login_password')} placeholder={t('login_password')} placeholderTextColor="#64748B"
            style={styles.emailInput} value={password} onChangeText={setPassword} secureTextEntry
            autoComplete="current-password" onSubmitEditing={submit} editable={!login.isPending} />
          {login.isError && <Text accessibilityRole="alert" style={styles.loginError}>{login.error.message}</Text>}
          <TouchableOpacity accessibilityRole="button" style={[styles.btn, styles.ownerBtn,
            (!email.trim() || !password || login.isPending) && styles.loginDisabled]}
            disabled={!email.trim() || !password || login.isPending} onPress={submit}>
            {login.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>{t('login_email_submit')}</Text>}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function DemoLogin() {
  const { t } = useTranslation();
  const { data: users, isLoading: usersLoading } = useUsers();
  const { mutate: login, isPending: loginPending } = useLogin();
  const [agentModalVisible, setAgentModalVisible] = useState(false);

  function handleOwnerLogin() {
    login('user-owner');
  }

  function handleAgentLogin(user: User) {
    login(user.id, {
      onSuccess: () => {
        setAgentModalVisible(false);
      },
    });
  }

  const agents = users?.filter((u) => u.role === 'agent') ?? [];

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        {/* Demo badge */}
        <View style={styles.demoBadge}>
          <Text style={styles.demoBadgeText}>🧪 {t('demo_badge')}</Text>
        </View>

        {/* Logo & Header */}
        <View style={styles.header}>
          <Text style={styles.logo}>🥛</Text>
          <Text style={styles.title}>{t('app_name')}</Text>
          <Text style={styles.subtitle}>Shree Dairy • Agra, UP</Text>
        </View>

        {/* Buttons */}
        <View style={styles.buttons}>
          <TouchableOpacity
            style={[styles.btn, styles.ownerBtn]}
            onPress={handleOwnerLogin}
            disabled={loginPending}
            activeOpacity={0.85}
          >
            {loginPending ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Text style={styles.btnIcon}>👨‍💼</Text>
                <Text style={styles.btnText}>{t('login_owner')}</Text>
                <Text style={styles.btnSub}>Full management, billing, reports & settings</Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.btn, styles.agentBtn]}
            onPress={() => setAgentModalVisible(true)}
            disabled={loginPending}
            activeOpacity={0.85}
          >
            <Text style={styles.btnIcon}>🛵</Text>
            <Text style={styles.btnText}>{t('login_agent')}</Text>
            <Text style={styles.btnSub}>Today's routes, mark deliveries & apply for leave</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.footer}>No password required in demo mode</Text>
      </View>

      {/* Agent Picker Modal */}
      <Modal visible={agentModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>{t('select_agent')}</Text>
            {usersLoading ? (
              <ActivityIndicator color={COLORS.primary} style={{ margin: 24 }} />
            ) : (
              <FlatList
                data={agents}
                keyExtractor={(u) => u.id}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={styles.agentRow}
                    onPress={() => handleAgentLogin(item)}
                    disabled={loginPending}
                  >
                    <View style={styles.agentAvatar}>
                      <Text style={styles.agentAvatarText}>{item.name[0]}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.agentName}>{item.name}</Text>
                      <Text style={styles.agentPhone}>{item.phone}</Text>
                    </View>
                    <Text style={{ fontSize: 18, color: COLORS.textMuted }}>→</Text>
                  </TouchableOpacity>
                )}
              />
            )}
            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={() => setAgentModalVisible(false)}
            >
              <Text style={styles.cancelBtnText}>{t('cancel')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  emailInput: { minHeight: 48, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 12, backgroundColor: '#FFFFFF', color: '#0F172A' },
  loginError: { color: '#B91C1C', fontSize: 14, marginBottom: 8 },
  loginDisabled: { opacity: 0.55 },

  safe: { flex: 1, backgroundColor: COLORS.bg },
  container: { flex: 1, paddingHorizontal: 24, justifyContent: 'center' },
  demoBadge: {
    alignSelf: 'center', backgroundColor: COLORS.badge, borderRadius: 20,
    paddingHorizontal: 14, paddingVertical: 6, marginBottom: 32,
  },
  demoBadgeText: { color: COLORS.badgeText, fontWeight: '600', fontSize: 13 },
  header: { alignItems: 'center', marginBottom: 40 },
  logo: { fontSize: 64, marginBottom: 12 },
  title: { fontSize: 32, fontWeight: '800', color: COLORS.text, letterSpacing: -0.5 },
  subtitle: { fontSize: 16, color: COLORS.textMuted, marginTop: 4 },
  buttons: { gap: 16 },
  btn: {
    borderRadius: 16, padding: 20, alignItems: 'center',
    shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  ownerBtn: { backgroundColor: COLORS.primary },
  agentBtn: { backgroundColor: COLORS.secondary },
  btnIcon: { fontSize: 32, marginBottom: 6 },
  btnText: { fontSize: 20, fontWeight: '700', color: '#fff' },
  btnSub: { fontSize: 13, color: 'rgba(255,255,255,0.85)', marginTop: 4, textAlign: 'center' },
  footer: { textAlign: 'center', color: COLORS.textMuted, fontSize: 13, marginTop: 32 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 24, maxHeight: '60%',
  },
  modalTitle: { fontSize: 20, fontWeight: '700', color: COLORS.text, marginBottom: 16 },
  agentRow: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: COLORS.border, gap: 14,
  },
  agentAvatar: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.primary,
    justifyContent: 'center', alignItems: 'center',
  },
  agentAvatarText: { color: '#fff', fontSize: 18, fontWeight: '700' },
  agentName: { fontSize: 16, fontWeight: '600', color: COLORS.text },
  agentPhone: { fontSize: 13, color: COLORS.textMuted, marginTop: 2 },
  cancelBtn: {
    marginTop: 16, padding: 14, alignItems: 'center',
    backgroundColor: COLORS.border, borderRadius: 12,
  },
  cancelBtnText: { color: COLORS.text, fontWeight: '600', fontSize: 16 },
});
