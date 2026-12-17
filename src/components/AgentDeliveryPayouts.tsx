import { useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Calendar } from 'react-native-calendars';
import { summarizeAgentDeliveries } from '../domain/agentDeliveries';
import { endOfMonth, formatDate, formatMonthYear, nextMonthStart, prevMonthStart, startOfMonth, today } from '../domain/dates';
import { formatINR, toPaise } from '../domain/money';
import type { Agent, AgentPayout, AgentPayoutPeriod, Product } from '../domain/types';
import { agentPayoutsEnabled, useAgentPayouts, useSaveAgentPayout } from '../hooks/useAgentPayouts';
import { useOrdersInRange } from '../hooks/useOrders';
import { useTranslation } from '../i18n';
import { DeliverySheet } from './DeliverySheets';

const periods: AgentPayoutPeriod[] = ['daily', 'monthly'];
const quantities = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 6 });

export function AgentDeliveryPayouts({ agents, products }: {
  agents: Agent[];
  products: ReadonlyMap<string, Product>;
}) {
  const { t, language } = useTranslation();
  const [date, setDate] = useState(today);
  const [period, setPeriod] = useState<AgentPayoutPeriod>('daily');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [editing, setEditing] = useState<{ name: string; payout: AgentPayout; dailyPaid: number }>();
  const month = startOfMonth(date);
  const monthly = period === 'monthly';
  const start = monthly ? month : date;
  const currentDate = today();
  const monthEnd = month === startOfMonth(currentDate) ? currentDate : endOfMonth(date);
  const orders = useOrdersInRange(start, monthly ? monthEnd : date);
  const payouts = useAgentPayouts(month);
  const summaries = summarizeAgentDeliveries(orders.data ?? []);
  const shownAgents = agents.filter((agent) => (agent.isActive && !agent.isArchived) ||
    summaries.has(agent.id) || payouts.data?.some((payout) => payout.agentId === agent.id));

  return (
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.title}>{t('agent_deliveries_and_payouts')}</Text>
      <View style={styles.row} accessibilityRole="tablist">
        {periods.map((option) => (
          <Pressable key={option} accessibilityRole="tab" accessibilityState={{ selected: period === option }}
            style={[styles.tab, period === option && styles.selected]} onPress={() => setPeriod(option)}>
            <Text style={styles.link}>{t(option === 'daily' ? 'payout_daily' : 'payout_monthly')}</Text>
          </Pressable>
        ))}
      </View>
      {monthly ? (
        <View style={styles.row}>
          <Pressable accessibilityRole="button" accessibilityLabel={t('previous_month')} style={styles.control}
            onPress={() => setDate(prevMonthStart(date))}><Text style={styles.link}>‹</Text></Pressable>
          <Text style={styles.name}>{formatMonthYear(date)}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={t('next_month')} style={styles.control}
            disabled={month >= startOfMonth(today())} onPress={() => setDate(nextMonthStart(date))}>
            <Text style={month >= startOfMonth(today()) ? styles.secondary : styles.link}>›</Text>
          </Pressable>
        </View>
      ) : (
        <Pressable accessibilityRole="button" accessibilityLabel={`${t('choose_date')} · ${formatDate(date)}`} style={styles.control}
          onPress={() => setPickerOpen(true)}><Text style={styles.link}>{formatDate(date)} ▾</Text></Pressable>
      )}
      {orders.isPending ? <ActivityIndicator color="#2563EB" /> : orders.isError && !orders.data ? (
        <Pressable accessibilityRole="button" onPress={() => void orders.refetch()}><Text style={styles.link}>{t('error')} · {t('retry')}</Text></Pressable>
      ) : !shownAgents.length ? <Text style={styles.secondary}>{t('empty_state')}</Text> : shownAgents.map((agent) => {
        const summary = summaries.get(agent.id);
        const agentPayments = payouts.data?.filter((payment) => payment.agentId === agent.id) ?? [];
        const amount = agentPayments.find((payment) => payment.period === period && payment.periodStart === start)?.amountPaise ?? 0;
        const dailyPaid = agentPayments.reduce((total, payment) => total + (payment.period === 'daily' ? payment.amountPaise : 0), 0);
        return (
          <View key={agent.id} style={styles.agent}>
            <View style={styles.row}>
              <Text style={[styles.name, styles.grow]}>{agent.name}</Text>
              <Text style={styles.secondary}>{t('progress', { delivered: summary?.completed ?? 0, total: summary?.total ?? 0 })}</Text>
            </View>
            {[...(summary?.products ?? [])].map(([id, item]) => {
              const product = products.get(id);
              const name = language === 'hi' ? product?.nameHi : product?.nameEn;
              return (
                <View style={styles.row} key={id}>
                  <Text style={[styles.secondary, styles.grow]}>{name ?? id} · {quantities.format(item.quantity)}{product ? ` ${t(`unit_${product.unit}`)}` : ''}</Text>
                  <Text style={styles.secondary}>{formatINR(item.valuePaise)}</Text>
                </View>
              );
            })}
            <View style={styles.row}>
              <Text style={styles.name}>{t('delivery_value')}</Text>
              <Text style={styles.name}>{formatINR(summary?.valuePaise ?? 0)}</Text>
            </View>
            {payouts.data && (
              <View style={styles.payment}>
                {monthly && (
                  <View style={styles.row}><Text style={styles.secondary}>{t('daily_payouts_total')}</Text><Text style={styles.secondary}>{formatINR(dailyPaid)}</Text></View>
                )}
                <View style={styles.row}>
                  <Text style={styles.secondary}>{t(monthly ? 'monthly_payout' : 'daily_payout')}</Text>
                  <Text style={styles.name}>{formatINR(amount)}</Text>
                </View>
                {monthly && (
                  <View style={styles.row}><Text style={styles.name}>{t('total_agent_paid')}</Text><Text style={styles.name}>{formatINR(dailyPaid + amount)}</Text></View>
                )}
                <Pressable accessibilityRole="button" style={styles.edit} onPress={() => setEditing({
                  name: agent.name, payout: { agentId: agent.id, period, periodStart: start, amountPaise: amount }, dailyPaid,
                })}>
                  <Text style={styles.link}>{t(amount ? 'edit_agent_payout' : 'record_agent_payout')}</Text>
                </Pressable>
              </View>
            )}
          </View>
        );
      })}
      {agentPayoutsEnabled && payouts.isLoading && <ActivityIndicator color="#2563EB" />}
      {payouts.isError && !payouts.data && (
        <Pressable accessibilityRole="button" onPress={() => void payouts.refetch()}><Text style={styles.link}>{t('error')} · {t('retry')}</Text></Pressable>
      )}
      {pickerOpen && (
        <DeliverySheet title={t('choose_date')} onClose={() => setPickerOpen(false)}>
          <Calendar current={date} maxDate={today()} markedDates={{ [date]: { selected: true } }} onDayPress={(day) => {
            setDate(day.dateString);
            setPickerOpen(false);
          }} />
        </DeliverySheet>
      )}
      {editing && <AgentPayoutSheet {...editing} onClose={() => setEditing(undefined)} />}
    </View>
  );
}

function AgentPayoutSheet({ name, payout, dailyPaid, onClose }: {
  name: string;
  payout: AgentPayout;
  dailyPaid: number;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const savePayout = useSaveAgentPayout();
  const saving = useRef(false);
  const [amount, setAmount] = useState(payout.amountPaise ? (payout.amountPaise / 100).toFixed(2) : '');
  const monthly = payout.period === 'monthly';

  async function save() {
    if (saving.current) return;
    const value = amount.trim().replace(',', '.');
    const amountPaise = toPaise(Number(value));
    if (!/^\d+(\.\d{1,2})?$/.test(value) || !Number.isSafeInteger(amountPaise) || amountPaise <= 0) {
      Alert.alert(t('error'), t('invalid_agent_payout'));
      return;
    }
    saving.current = true;
    try {
      await savePayout.mutateAsync({ ...payout, amountPaise });
      onClose();
    } catch {
      Alert.alert(t('error'), t('payout_save_failed'));
    } finally {
      saving.current = false;
    }
  }

  return (
    <DeliverySheet title={t(monthly ? 'monthly_payout' : 'daily_payout')} onClose={() => { if (!saving.current) onClose(); }}>
      <Text style={styles.name}>{name} · {monthly ? formatMonthYear(payout.periodStart) : formatDate(payout.periodStart)}</Text>
      {monthly && dailyPaid > 0 && <Text style={styles.secondary}>{t('daily_payouts_total')} · {formatINR(dailyPaid)}</Text>}
      <Text style={styles.secondary}>{t('payment_amount')}</Text>
      <TextInput accessibilityLabel={t('payment_amount')} style={styles.input} keyboardType="decimal-pad"
        value={amount} onChangeText={setAmount} editable={!savePayout.isPending} />
      <Pressable accessibilityRole="button" style={styles.save} disabled={savePayout.isPending} onPress={() => void save()}>
        {savePayout.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>{t('save')}</Text>}
      </Pressable>
    </DeliverySheet>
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
  tab: { flex: 1, minHeight: 44, borderRadius: 8, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' },
  selected: { backgroundColor: '#DBEAFE' },
  control: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 8, backgroundColor: '#F1F5F9' },
  agent: { gap: 8, paddingTop: 12, borderTopWidth: 1, borderColor: '#E2E8F0' },
  payment: { backgroundColor: '#F8FAFC', borderRadius: 8, paddingHorizontal: 10, paddingTop: 10, gap: 5 },
  edit: { alignSelf: 'flex-start', justifyContent: 'center', minHeight: 44 },
  input: { minHeight: 44, paddingHorizontal: 12, borderWidth: 1, borderColor: '#94A3B8', borderRadius: 8, color: '#0F172A' },
  save: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 8, backgroundColor: '#1D4ED8' },
  saveText: { color: '#fff', fontWeight: '700' },
});
