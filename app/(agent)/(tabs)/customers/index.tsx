import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { IconButton } from '../../../../src/components/ActionIcon';
import { CustomerMapButton } from '../../../../src/components/CustomerMapButton';
import { CustomerStatusBadge } from '../../../../src/components/CustomerStatusBadge';
import { today } from '../../../../src/domain/dates';
import { useHolidaysOnDate } from '../../../../src/hooks/useHolidays';
import { AgentCustomerSheet } from '../../../../src/components/AgentCustomerSheet';
import { AddressLine } from '../../../../src/components/AddressLine';
import { BottleCounts } from '../../../../src/components/BottleCounts';
import { CustomerSearchInput } from '../../../../src/components/CustomerSearchInput';
import { matchesCustomerSearch } from '../../../../src/domain/deliveries';
import { useAgents } from '../../../../src/hooks/useAgents';
import { bottleTrackingEnabled, useBottleBalances } from '../../../../src/hooks/useBottles';
import { agentCustomerCreationEnabled, useCustomers } from '../../../../src/hooks/useCustomers';
import { useTranslation } from '../../../../src/i18n';
import { getWhatsAppNumber, openDialer, openWhatsAppChat } from '../../../../src/utils/whatsapp';

export default function AgentCustomersScreen() {
  const { t, text } = useTranslation();
  const customers = useCustomers();
  const agents = useAgents();
  const bottles = useBottleBalances();
  const [search, setSearch] = useState('');
  const [adding, setAdding] = useState(false);
  const holidays = useHolidaysOnDate(today());
  const onHoliday = new Set(holidays.data?.map(({ customerId }) => customerId));
  const agentNames = new Map(agents.data?.map((agent) => [agent.id, text(agent.name, agent.nameHi)]));
  const visibleCustomers = (customers.data ?? [])
    .filter((customer) => matchesCustomerSearch(customer, search) || text(customer.name).includes(search.trim()))
    .sort((a, b) => a.name.localeCompare(b.name));

  function assignedAgentName(agentId: string) {
    if (!agentId) return t('agent_unassigned');
    return agentNames.get(agentId) ?? t(agents.isLoading ? 'loading' : 'assigned_agent_unavailable');
  }

  function refresh() {
    void Promise.all([customers.refetch(), agents.refetch(), holidays.refetch(), ...(bottleTrackingEnabled ? [bottles.refetch()] : [])]);
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <Text accessibilityRole="header" style={styles.title}>{t('customers_title')}</Text>
          {agentCustomerCreationEnabled && <IconButton name="add" prominent label={t('add_customer')} onPress={() => setAdding(true)} />}
        </View>
        <CustomerSearchInput value={search} onChangeText={setSearch} />
      </View>
      {customers.isLoading ? (
        <ActivityIndicator style={styles.message} color="#2563EB" size="large" />
      ) : customers.isError && !customers.data ? (
        <Pressable accessibilityRole="button" style={styles.message} onPress={() => void customers.refetch()}>
          <Text style={styles.secondary}>{t('error')} · {t('retry')}</Text>
        </Pressable>
      ) : (
        <FlatList
          data={visibleCustomers}
          keyExtractor={(customer) => customer.id}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={customers.isRefetching || agents.isRefetching || bottles.isRefetching || holidays.isRefetching} onRefresh={refresh} />}
          ListEmptyComponent={<Text style={[styles.message, styles.secondary]}>{t(search.trim() ? 'no_matching_customers' : 'empty_state')}</Text>}
          renderItem={({ item: customer }) => (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Pressable
                  accessibilityRole="button"
                  style={styles.customer}
                  onPress={() => router.push({ pathname: '/(agent)/customers/[customerId]', params: { customerId: customer.id } })}
                >
                  <Text style={styles.name}>{text(customer.name)}</Text>
                  <AddressLine address={customer.address} landmark={customer.landmark} />
                  <Text style={styles.assignment}>{t('customer_agent')} · {assignedAgentName(customer.agentId)}</Text>
                  <CustomerStatusBadge status={customer.status} onHoliday={onHoliday.has(customer.id)} />
                </Pressable>
                <View style={styles.actions}>
                  <IconButton
                    name="phone"
                    label={`${t('call_customer')} ${customer.name}`}
                    disabled={!customer.phone}
                    onPress={() => openDialer(customer.phone)}
                  />
                  <CustomerMapButton customer={customer} />
                  <IconButton
                    name="whatsapp"
                    tone="whatsapp"
                    label={`${t('message_on_whatsapp')} · ${customer.name}`}
                    disabled={!getWhatsAppNumber(customer.phone)}
                    onPress={() => void openWhatsAppChat(customer.phone).catch(() => Alert.alert(t('whatsapp_open_error')))}
                  />
                </View>
              </View>
              {bottles.data && (
                <View style={styles.bottles}><BottleCounts balance={bottles.data[customer.id]} /></View>
              )}
            </View>
          )}
        />
      )}
      {adding && <AgentCustomerSheet onClose={() => setAdding(false)} onCreated={(customer) => {
        setAdding(false);
        setSearch('');
        router.push({ pathname: '/(agent)/customers/[customerId]', params: { customerId: customer.id } });
      }} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { backgroundColor: '#fff', paddingHorizontal: 16, paddingVertical: 12, gap: 10, borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  title: { color: '#0F172A', fontSize: 24, fontWeight: '800' },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  list: { padding: 16, gap: 10 },
  card: { gap: 8, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#fff' },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  bottles: { borderTopWidth: 1, borderColor: '#E2E8F0', paddingTop: 8 },
  customer: { flex: 1, alignSelf: 'stretch', justifyContent: 'center', gap: 6 },
  actions: { flexDirection: 'row' },
  name: { color: '#0F172A', fontSize: 16, fontWeight: '700' },
  assignment: { color: '#1E40AF', fontSize: 13, fontWeight: '600' },
  secondary: { color: '#475569', fontSize: 14 },
  message: { margin: 20, alignItems: 'center', textAlign: 'center' },
});
