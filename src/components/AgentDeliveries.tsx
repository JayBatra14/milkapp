import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Calendar } from 'react-native-calendars';
import { summarizeAgentDeliveries } from '../domain/agentDeliveries';
import { summarizeAgentBottles } from '../domain/bottles';
import { endOfMonth, formatDate, formatMonthYear, nextMonthStart, prevMonthStart, startOfMonth, today } from '../domain/dates';
import { formatINR } from '../domain/money';
import type { Agent, Product } from '../domain/types';
import { useOrdersInRange } from '../hooks/useOrders';
import { bottleTrackingEnabled, useAgentBottleHandoffs } from '../hooks/useBottles';
import { useTranslation } from '../i18n';
import { DeliverySheet } from './DeliverySheets';
import { AgentBottleHandoffSheet } from './AgentBottleHandoffSheet';
import { IconButton } from './ActionIcon';

export function AgentDeliveries({ agents, products }: { agents: Agent[]; products: ReadonlyMap<string, Product> }) {
  const { t, language, text } = useTranslation();
  const quantityFormat = new Intl.NumberFormat(language === 'hi' ? 'hi-IN' : 'en-IN', { maximumFractionDigits: 6 });
  const [date, setDate] = useState(today);
  const [monthly, setMonthly] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [bottleAgent, setBottleAgent] = useState<Agent>();
  const month = startOfMonth(date);
  const currentDate = today();
  const currentMonth = startOfMonth(currentDate);
  const monthEnd = month === currentMonth ? currentDate : endOfMonth(month);
  const orders = useOrdersInRange(monthly ? month : date, monthly ? monthEnd : date);
  const handoffs = useAgentBottleHandoffs();
  const bottles = summarizeAgentBottles(handoffs.data ?? [], monthly ? month : date, monthly ? monthEnd : date);
  const summaries = summarizeAgentDeliveries(orders.data ?? []);
  const shownAgents = agents.filter((agent) => (agent.isActive && !agent.isArchived) || (summaries.get(agent.id)?.completed ?? 0) > 0 || bottles.has(agent.id));

  return (
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.title}>{t('agent_deliveries')}</Text>
      <View style={styles.row} accessibilityRole="tablist">
        {([false, true] as const).map((option) => (
          <Pressable key={String(option)} accessibilityRole="tab" accessibilityState={{ selected: monthly === option }}
            style={[styles.tab, monthly === option && styles.selected]} onPress={() => setMonthly(option)}>
            <Text style={styles.link}>{t(option ? 'payout_monthly' : 'payout_daily')}</Text>
          </Pressable>
        ))}
      </View>
      {monthly ? (
        <View style={styles.row}>
          <Pressable accessibilityRole="button" accessibilityLabel={t('previous_month')} style={styles.control}
            onPress={() => setDate(prevMonthStart(date))}><Text style={styles.link}>‹</Text></Pressable>
          <Text style={styles.name}>{formatMonthYear(month)}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={t('next_month')} style={styles.control}
            disabled={month >= currentMonth} onPress={() => setDate(nextMonthStart(date))}>
            <Text style={month >= currentMonth ? styles.secondary : styles.link}>›</Text>
          </Pressable>
        </View>
      ) : (
        <Pressable accessibilityRole="button" accessibilityLabel={`${t('choose_date')} · ${formatDate(date)}`} style={styles.control}
          onPress={() => setPickerOpen(true)}><Text style={styles.link}>{formatDate(date)} ▾</Text></Pressable>
      )}
      {bottleTrackingEnabled && handoffs.isError && !handoffs.data && (
        <Pressable accessibilityRole="button" onPress={() => void handoffs.refetch()}>
          <Text style={styles.link}>{t('agent_bottles_title')} · {t('retry')}</Text>
        </Pressable>
      )}
      {orders.isPending ? <ActivityIndicator color="#2563EB" /> : orders.isError && !orders.data ? (
        <Pressable accessibilityRole="button" onPress={() => void orders.refetch()}><Text style={styles.link}>{t('error')} · {t('retry')}</Text></Pressable>
      ) : !shownAgents.length ? <Text style={styles.secondary}>{t('empty_state')}</Text> : shownAgents.map((agent) => {
        const summary = summaries.get(agent.id);
        const bottleTotals = bottles.get(agent.id);
        return (
          <View key={agent.id} style={styles.agent}>
            <View style={styles.row}>
              <View style={styles.grow}>
                <Text style={styles.name}>{text(agent.name, agent.nameHi)}</Text>
                <Text style={styles.secondary}>{t('agent_delivered_count', { count: summary?.completed ?? 0 })}</Text>
              </View>
              <View style={styles.value}>
                <Text style={styles.name}>{formatINR(summary?.valuePaise ?? 0)}</Text>
                <Text style={styles.secondary}>{t('delivery_value')}</Text>
              </View>
            </View>
            {!!summary?.products.size && (
              <View style={styles.products}>
                {[...summary.products].map(([id, total]) => {
                  const product = products.get(id);
                  const name = (language === 'hi' ? product?.nameHi : product?.nameEn) ?? id;
                  const quantity = quantityFormat.format(total.quantity);
                  return (
                    <View key={id} style={styles.row}>
                      <Text style={[styles.secondary, styles.grow]}>{name} · {quantity}{product ? ` ${t(`unit_${product.unit}`)}` : ''}</Text>
                      <Text style={styles.secondary}>{formatINR(total.valuePaise)}</Text>
                    </View>
                  );
                })}
              </View>
            )}
            {bottleTrackingEnabled && handoffs.data && (
              <View style={[styles.row, styles.bottles]}>
                <View style={styles.grow}>
                  <Text style={styles.secondary}>{t('agent_bottles_given')}</Text>
                  <Text style={styles.name}>{bottleTotals?.given ?? 0}</Text>
                </View>
                <View style={styles.grow}>
                  <Text style={styles.secondary}>{t('agent_bottles_returned')}</Text>
                  <Text style={styles.name}>{bottleTotals?.returned ?? 0}</Text>
                </View>
                <IconButton name={bottleTotals ? 'edit' : 'add'} label={t('agent_bottles_record')} onPress={() => setBottleAgent(agent)} />
              </View>
            )}
          </View>
        );
      })}
      {pickerOpen && (
        <DeliverySheet title={t('choose_date')} onClose={() => setPickerOpen(false)}>
          <Calendar current={date} maxDate={currentDate} markedDates={{ [date]: { selected: true } }} onDayPress={(day) => {
            setDate(day.dateString);
            setPickerOpen(false);
          }} />
        </DeliverySheet>
      )}
      {bottleAgent && handoffs.data && (
        <AgentBottleHandoffSheet agent={bottleAgent} initialDate={date} handoffs={handoffs.data}
          onClose={() => setBottleAgent(undefined)} onSaved={(savedDate) => { setDate(savedDate); setBottleAgent(undefined); }} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#fff', padding: 14, gap: 10, borderRadius: 14, borderWidth: 1, borderColor: '#E2E8F0' },
  title: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  name: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  secondary: { fontSize: 13, color: '#475569' },
  link: { fontSize: 14, fontWeight: '700', color: '#1D4ED8' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  grow: { flex: 1 },
  value: { alignItems: 'flex-end', flexShrink: 1 },
  tab: { flex: 1, minHeight: 44, borderRadius: 8, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' },
  selected: { backgroundColor: '#DBEAFE' },
  control: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 8, backgroundColor: '#F1F5F9' },
  agent: { gap: 8, paddingTop: 10, borderTopWidth: 1, borderColor: '#E2E8F0' },
  products: { gap: 5, padding: 8, backgroundColor: '#F8FAFC', borderRadius: 8 },
  bottles: { paddingLeft: 9, paddingVertical: 3, backgroundColor: '#EFF6FF', borderRadius: 8 },
});
