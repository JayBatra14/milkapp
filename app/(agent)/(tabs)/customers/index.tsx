import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { IconButton } from '../../../../src/components/ActionIcon';
import { AddressLine } from '../../../../src/components/AddressLine';
import { CustomerSearchInput } from '../../../../src/components/CustomerSearchInput';
import { matchesCustomerSearch } from '../../../../src/domain/deliveries';
import { useAgents } from '../../../../src/hooks/useAgents';
import { useCustomers } from '../../../../src/hooks/useCustomers';
import { useTranslation } from '../../../../src/i18n';
import { openDialer } from '../../../../src/utils/whatsapp';

export default function AgentCustomersScreen() {
  const { t } = useTranslation();
  const customers = useCustomers();
  const agents = useAgents();
  const [search, setSearch] = useState('');
  const agentNames = new Map(agents.data?.map((agent) => [agent.id, agent.name]));
  const visibleCustomers = (customers.data ?? [])
    .filter((customer) => matchesCustomerSearch(customer, search))
    .sort((a, b) => a.name.localeCompare(b.name));

  function assignedAgentName(agentId: string) {
    if (!agentId) return t('agent_unassigned');
    return agentNames.get(agentId) ?? t(agents.isLoading ? 'loading' : 'assigned_agent_unavailable');
  }

  function refresh() {
    void Promise.all([customers.refetch(), agents.refetch()]);
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={styles.title}>{t('customers_title')}</Text>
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
          refreshControl={<RefreshControl refreshing={customers.isRefetching || agents.isRefetching} onRefresh={refresh} />}
          ListEmptyComponent={<Text style={[styles.message, styles.secondary]}>{t(search.trim() ? 'no_matching_customers' : 'empty_state')}</Text>}
          renderItem={({ item: customer }) => (
            <View style={styles.card}>
              <Pressable
                accessibilityRole="button"
                style={styles.customer}
                onPress={() => router.push({ pathname: '/(agent)/customers/[customerId]', params: { customerId: customer.id } })}
              >
                <Text style={styles.name}>{customer.name}</Text>
                <AddressLine address={customer.address} landmark={customer.landmark} />
                <Text style={styles.assignment}>{t('customer_agent')} · {assignedAgentName(customer.agentId)}</Text>
              </Pressable>
              <IconButton
                name="phone"
                label={`${t('call_customer')} ${customer.name}`}
                disabled={!customer.phone}
                onPress={() => openDialer(customer.phone)}
              />
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { backgroundColor: '#fff', paddingHorizontal: 16, paddingVertical: 12, gap: 10, borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  title: { color: '#0F172A', fontSize: 24, fontWeight: '800' },
  list: { padding: 16, gap: 10 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#fff' },
  customer: { flex: 1, alignSelf: 'stretch', justifyContent: 'center', gap: 6 },
  name: { color: '#0F172A', fontSize: 16, fontWeight: '700' },
  assignment: { color: '#1E40AF', fontSize: 13, fontWeight: '600' },
  secondary: { color: '#475569', fontSize: 14 },
  message: { margin: 20, alignItems: 'center', textAlign: 'center' },
});
