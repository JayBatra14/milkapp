import { useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { IconButton } from '../../../src/components/ActionIcon';
import { AddressLine } from '../../../src/components/AddressLine';
import { DeliverySheet } from '../../../src/components/DeliverySheets';
import { matchesCustomerSearch } from '../../../src/domain/deliveries';
import { Agent } from '../../../src/domain/types';
import { useAgents, useCreateAgent, useDeactivateAgent, useDeleteAgent, useUpdateAgent } from '../../../src/hooks/useAgents';
import { useCustomers } from '../../../src/hooks/useCustomers';
import { useTranslation } from '../../../src/i18n';
import { openMapSearch } from '../../../src/utils/whatsapp';

export default function OwnerAgentsScreen() {
  const { t, text } = useTranslation();
  const agentsQuery = useAgents();
  const { data: customers = [] } = useCustomers();
  const create = useCreateAgent();
  const update = useUpdateAgent();
  const deactivate = useDeactivateAgent();
  const remove = useDeleteAgent();

  const [editing, setEditing] = useState<Agent | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Agent | null>(null);
  const [replacementId, setReplacementId] = useState<string>();
  const [search, setSearch] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [area, setArea] = useState('');

  const agents = (agentsQuery.data ?? []).filter((agent) => !agent.isArchived);
  const term = search.trim().toLowerCase();
  const visible = agents.filter((agent) => matchesCustomerSearch(agent, search) || agent.area.toLowerCase().includes(term));
  const saving = create.isPending || update.isPending;

  function showEditor(agent: Agent | 'new') {
    setName(agent === 'new' ? '' : agent.name);
    setPhone(agent === 'new' ? '' : agent.phone);
    setArea(agent === 'new' ? '' : agent.area);
    setEditing(agent);
  }

  function handleError(error: Error) {
    Alert.alert(t('error'), error.message);
  }

  function save() {
    if (!editing || saving) return;
    const data = { name: name.trim(), phone: phone.trim(), area: area.trim() };
    if (!data.name || !data.phone || !data.area) {
      Alert.alert(t('error'), t('agent_required'));
      return;
    }
    const options = { onSuccess: () => setEditing(null), onError: handleError };
    if (editing === 'new') create.mutate({ ...data, isActive: true }, options);
    else update.mutate({ id: editing.id, patch: data }, options);
  }

  function handleDeactivate(agent: Agent) {
    Alert.alert(t('deactivate_agent'), t('deactivate_confirm'), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('deactivate_agent'), style: 'destructive', onPress: () => deactivate.mutate(agent.id, { onError: handleError }) },
    ]);
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.topBar}>
        <Pressable accessibilityRole="button" onPress={() => router.back()}><Text style={styles.backBtnText}>‹ {t('back')}</Text></Pressable>
        <Text accessibilityRole="header" style={styles.title}>{t('agents_title')}</Text>
        <Pressable accessibilityRole="button" style={styles.addBtn} onPress={() => showEditor('new')}>
          <Text style={styles.addBtnText}>+ {t('add')}</Text>
        </Pressable>
      </View>
      <TextInput
        accessibilityLabel={t('search_agents')}
        placeholder={t('search_agents')}
        placeholderTextColor="#64748B"
        style={[styles.input, styles.search]}
        autoCorrect={false}
        returnKeyType="search"
        value={search}
        onChangeText={setSearch}
      />

      {agentsQuery.isLoading ? (
        <View style={styles.center}><ActivityIndicator size="large" color="#2563EB" /></View>
      ) : agentsQuery.isError && !agentsQuery.data ? (
        <Pressable style={styles.action} onPress={() => void agentsQuery.refetch()}><Text style={styles.empty}>{t('retry')}</Text></Pressable>
      ) : (
        <FlatList
          data={visible}
          keyExtractor={(agent) => agent.id}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.list}
          ListEmptyComponent={<Text style={styles.empty}>{t('no_matching_agents')}</Text>}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Pressable accessibilityRole="button" accessibilityLabel={`${t('agent_profile')} · ${text(item.name, item.nameHi)}`}
                  style={styles.cardIdentity} onPress={() => router.push({ pathname: '/(owner)/agents/[agentId]', params: { agentId: item.id } })}>
                  <View style={styles.avatar}><Text style={styles.avatarText}>{item.name[0]}</Text></View>
                  <View style={styles.details}>
                    <View style={styles.nameRow}>
                      <Text style={[styles.name, styles.agentName]}>{text(item.name, item.nameHi)}</Text>
                      <View style={styles.statusBadge}>
                        <Text style={[styles.statusText, { color: item.isActive ? '#065F46' : '#991B1B' }]}>{t(item.isActive ? 'customer_active' : 'agent_inactive')}</Text>
                      </View>
                    </View>
                    <AddressLine address={text(item.area, item.areaHi)} />
                    <Text style={styles.phone}>{item.phone}</Text>
                  </View>
                  <Text style={styles.profileChevron}>›</Text>
                </Pressable>
                <IconButton name="pin" label={t('open_maps')} disabled={!item.area} onPress={() => openMapSearch(item.area)} />
              </View>
              <View style={styles.cardFooter}>
                <Text style={[styles.customersCount, styles.footerText]}>{t('assigned_customers', { count: customers.filter((customer) => customer.agentId === item.id).length })}</Text>
                <View style={styles.actions}>
                  <IconButton name="edit" label={`${t('edit_agent')} · ${text(item.name, item.nameHi)}`} onPress={() => showEditor(item)} />
                  {item.isActive && (
                    <IconButton name="deactivate" tone="warning" label={`${t('deactivate_agent')} · ${text(item.name, item.nameHi)}`} onPress={() => handleDeactivate(item)} />
                  )}
                  <IconButton
                    name="delete"
                    tone="danger"
                    label={`${t('delete_agent')} · ${text(item.name, item.nameHi)}`}
                    onPress={() => {
                      setReplacementId(undefined);
                      setDeleting(item);
                    }}
                  />
                </View>
              </View>
            </View>
          )}
        />
      )}

      {editing && (
        <DeliverySheet title={t(editing === 'new' ? 'add_agent' : 'edit_agent')} onClose={() => { if (!saving) setEditing(null); }}>
          <Text style={styles.name}>{t('agent_name')}</Text>
          <TextInput accessibilityLabel={t('agent_name')} style={styles.input} value={name} onChangeText={setName} editable={!saving} />
          <Text style={styles.name}>{t('agent_phone')}</Text>
          <TextInput accessibilityLabel={t('agent_phone')} style={styles.input} keyboardType="phone-pad" value={phone} onChangeText={setPhone} editable={!saving} />
          <Text style={styles.name}>{t('agent_area')}</Text>
          <TextInput accessibilityLabel={t('agent_area')} style={styles.input} value={area} onChangeText={setArea} editable={!saving} />
          <Pressable accessibilityRole="button" style={[styles.save, saving && styles.disabled]} disabled={saving} onPress={save}>
            {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.addBtnText}>{t('save')}</Text>}
          </Pressable>
        </DeliverySheet>
      )}

      {deleting && (
        <DeliverySheet title={t('delete_agent')} onClose={() => { if (!remove.isPending) setDeleting(null); }}>
          <Text style={styles.name}>{text(deleting.name, deleting.nameHi)}</Text>
          <Text style={styles.customersCount}>{t('delete_agent_help')}</Text>
          {agents.filter((agent) => agent.isActive && agent.id !== deleting.id).map((agent) => (
            <Pressable
              key={agent.id}
              accessibilityRole="radio"
              accessibilityState={{ checked: replacementId === agent.id }}
              style={[styles.choice, replacementId === agent.id && styles.selected]}
              disabled={remove.isPending}
              onPress={() => setReplacementId(replacementId === agent.id ? undefined : agent.id)}
            >
              <Text style={styles.actionText}>{text(agent.name, agent.nameHi)}</Text>
            </Pressable>
          ))}
          <Pressable accessibilityRole="button" style={[styles.save, styles.delete, remove.isPending && styles.disabled]} disabled={remove.isPending} onPress={() =>
            remove.mutate({ id: deleting.id, replacementId }, { onSuccess: () => setDeleting(null), onError: handleError })}>
            {remove.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.addBtnText}>{t('delete_agent')}</Text>}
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
    paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  backBtnText: { fontSize: 16, color: '#2563EB', fontWeight: '600' },
  title: { fontSize: 18, fontWeight: '700', color: '#0F172A' },
  addBtn: { backgroundColor: '#2563EB', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  addBtnText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  list: { padding: 16, gap: 12 },
  card: {
    backgroundColor: '#FFFFFF', borderRadius: 14, paddingHorizontal: 12, paddingTop: 12, paddingBottom: 8,
    borderWidth: 1, borderColor: '#E2E8F0',
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardIdentity: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  profileChevron: { color: '#1D4ED8', fontSize: 18, fontWeight: '700' },
  details: { flex: 1, gap: 3 },
  nameRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  avatar: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: '#EFF6FF',
    justifyContent: 'center', alignItems: 'center',
  },
  avatarText: { color: '#1D4ED8', fontSize: 16, fontWeight: '700' },
  name: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
  agentName: { flexShrink: 1 },
  phone: { fontSize: 13, color: '#475569' },
  statusBadge: { backgroundColor: '#F1F5F9', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  statusText: { fontSize: 11, fontWeight: '700' },
  cardFooter: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    marginTop: 8, paddingTop: 4, borderTopWidth: 1, borderTopColor: '#E2E8F0',
  },
  footerText: { flex: 1 },
  customersCount: { fontSize: 13, color: '#475569', fontWeight: '500' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },

  search: { margin: 16, marginBottom: 0 },
  empty: { color: '#475569', textAlign: 'center', padding: 16 },
  actions: { flexDirection: 'row', gap: 2 },
  action: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 6 },
  actionText: { color: '#1D4ED8', fontWeight: '700' },
  input: { minHeight: 44, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 9, padding: 10, color: '#0F172A' },
  choice: { minHeight: 44, padding: 10, justifyContent: 'center', borderRadius: 9, borderWidth: 1, borderColor: '#CBD5E1' },
  selected: { backgroundColor: '#DBEAFE', borderColor: '#2563EB' },
  save: { minHeight: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: '#2563EB', borderRadius: 9 },
  delete: { backgroundColor: '#B91C1C' },
  disabled: { opacity: 0.5 },
});
