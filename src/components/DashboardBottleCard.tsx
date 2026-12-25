import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { summarizeAgentBottles } from '../domain/bottles';
import type { Agent } from '../domain/types';
import { useAgentBottleHandoffs, useBottleBalances } from '../hooks/useBottles';
import { useCustomers } from '../hooks/useCustomers';
import { useTranslation } from '../i18n';
import { BottleCounts } from './BottleCounts';
import { DeliverySheet } from './DeliverySheets';

export function DashboardBottleCard({ agents }: { agents: ReadonlyMap<string, Agent> }) {
  const { t, text } = useTranslation();
  const balances = useBottleBalances();
  const handoffs = useAgentBottleHandoffs();
  const customers = useCustomers();
  const [openBreakdown, setOpenBreakdown] = useState<'customers' | 'agents'>();
  const agentBreakdown = [...summarizeAgentBottles(handoffs.data ?? [])].map(([agentId, counts]) => ({
    agentId, name: text(agents.get(agentId)?.name ?? agentId, agents.get(agentId)?.nameHi), counts,
  })).sort((a, b) => a.name.localeCompare(b.name));
  const agentCounts = agentBreakdown.reduce((total, { counts }) => ({
    given: total.given + counts.given,
    returned: total.returned + counts.returned,
  }), { given: 0, returned: 0 });
  const counts = Object.values(balances.data ?? {}).reduce((total, balance) => ({
    given: total.given + balance.given,
    pending: total.pending + balance.pending,
  }), { given: 0, pending: 0 });
  const breakdown = (customers.data ?? []).flatMap((customer) => {
    const balance = balances.data?.[customer.id];
    return balance ? [{ customer, balance }] : [];
  }).sort((a, b) => b.balance.pending - a.balance.pending || a.customer.name.localeCompare(b.customer.name));

  return (
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.title}>{t('bottle_tracking')}</Text>
      <Text style={styles.name}>{t('bottle_customer_totals')}</Text>
      {balances.data ? (
        <>
          <BottleCounts balance={counts} />
          <Pressable accessibilityRole="button" style={styles.button} onPress={() => setOpenBreakdown('customers')}>
            <Text style={styles.link}>{t('bottle_customer_breakdown')} ›</Text>
          </Pressable>
        </>
      ) : balances.isError ? (
        <Text accessibilityRole="button" style={styles.link} onPress={() => void balances.refetch()}>{t('retry')}</Text>
      ) : <ActivityIndicator color="#2563EB" />}
      <View style={styles.agentSection}>
        <Text style={styles.name}>{t('bottle_agent_totals')}</Text>
        {handoffs.data ? (
          <>
            <AgentBottleCounts {...agentCounts} />
            {!!agentBreakdown.length && (
              <Pressable accessibilityRole="button" style={styles.button} onPress={() => setOpenBreakdown('agents')}>
                <Text style={styles.link}>{t('bottle_agent_breakdown')} ›</Text>
              </Pressable>
            )}
          </>
        ) : handoffs.isError ? (
          <Text accessibilityRole="button" style={styles.link} onPress={() => void handoffs.refetch()}>{t('retry')}</Text>
        ) : <ActivityIndicator color="#2563EB" />}
      </View>
      {openBreakdown === 'customers' && (
        <DeliverySheet title={t('bottle_customer_breakdown')} onClose={() => setOpenBreakdown(undefined)}>
          {customers.isLoading ? <ActivityIndicator color="#2563EB" /> : customers.isError && !customers.data ? (
            <Text accessibilityRole="button" style={styles.link} onPress={() => void customers.refetch()}>{t('retry')}</Text>
          ) : breakdown.length ? breakdown.map(({ customer, balance }) => (
            <View key={customer.id} style={styles.customer}>
              <Text style={styles.name}>{text(customer.name)}</Text>
              <BottleCounts balance={balance} />
            </View>
          )) : <Text style={styles.empty}>{t('no_tracked_bottles')}</Text>}
        </DeliverySheet>
      )}
      {openBreakdown === 'agents' && (
        <DeliverySheet title={t('bottle_agent_breakdown')} onClose={() => setOpenBreakdown(undefined)}>
          {agentBreakdown.map(({ agentId, name, counts }) => (
            <View key={agentId} style={styles.customer}>
              <Text style={styles.name}>{name}</Text>
              <AgentBottleCounts {...counts} />
            </View>
          ))}
        </DeliverySheet>
      )}
    </View>
  );
}

function AgentBottleCounts({ given, returned }: { given: number; returned: number }) {
  const { t } = useTranslation();
  return (
    <View style={styles.counts}>
      <Text style={styles.empty}>{t('bottle_total_handed_out')} <Text style={styles.value}>{given}</Text></Text>
      <Text style={styles.empty}>{t('agent_bottles_returned')} <Text style={styles.value}>{returned}</Text></Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: 6, padding: 14, borderWidth: 1, borderColor: '#BFDBFE', borderRadius: 12, backgroundColor: '#EFF6FF' },
  title: { color: '#0F172A', fontSize: 16, fontWeight: '800' },
  name: { color: '#0F172A', fontSize: 14, fontWeight: '700' },
  button: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  link: { color: '#1E40AF', fontWeight: '700' },
  customer: { gap: 5, paddingVertical: 8, borderBottomWidth: 1, borderColor: '#E2E8F0' },
  agentSection: { gap: 6, paddingTop: 10, borderTopWidth: 1, borderColor: '#BFDBFE' },
  counts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 4 },
  value: { fontWeight: '800', fontVariant: ['tabular-nums'] },
  empty: { color: '#475569' },
});
