import { useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Calendar } from 'react-native-calendars';
import { IconButton } from '../../../src/components/ActionIcon';
import { AddressLine } from '../../../src/components/AddressLine';
import { DeliverySheet } from '../../../src/components/DeliverySheets';
import { DeliveryRouteSheet } from '../../../src/components/DeliveryRouteSheet';
import { formatDate, formatMonthYear, startOfMonth, today } from '../../../src/domain/dates';
import { formatINR, toPaise } from '../../../src/domain/money';
import type { Agent, AgentPayout, AgentPayoutPeriod, PaymentMode } from '../../../src/domain/types';
import { agentPayoutsEnabled, useAgentPayouts, useSaveAgentPayout } from '../../../src/hooks/useAgentPayouts';
import { useAgent } from '../../../src/hooks/useAgents';
import { deliveryPlanningEnabled } from '../../../src/hooks/useDeliveryPlanning';
import { useTranslation } from '../../../src/i18n';
import { openDialer } from '../../../src/utils/whatsapp';

const periods: AgentPayoutPeriod[] = ['daily', 'monthly'];
const modes: PaymentMode[] = ['cash', 'upi', 'bank', 'cheque'];

export default function OwnerAgentProfile() {
  const { agentId = '' } = useLocalSearchParams<{ agentId: string }>();
  const { t, text } = useTranslation();
  const agentQuery = useAgent(agentId);
  const payouts = useAgentPayouts(agentId);
  const [editor, setEditor] = useState<{ payout?: AgentPayout }>();
  const [routeOpen, setRouteOpen] = useState(false);
  const agent = agentQuery.data;
  const currentMonth = startOfMonth(today());
  const history = [...(payouts.data ?? [])].sort((a, b) =>
    (b.paidOn ?? b.periodStart).localeCompare(a.paidOn ?? a.periodStart));
  const totalPaid = history.reduce((sum, payout) => sum + payout.amountPaise, 0);
  const paidThisMonth = history.reduce((sum, payout) =>
    startOfMonth(payout.paidOn ?? payout.periodStart) === currentMonth ? sum + payout.amountPaise : sum, 0);

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('back')} style={styles.back}
          onPress={() => router.canGoBack() ? router.back() : router.replace('/(owner)/agents')}>
          <Text style={styles.arrow}>‹</Text>
        </Pressable>
        <Text accessibilityRole="header" style={[styles.title, styles.grow]}>{t('agent_profile')}</Text>
        {agent?.phone && <IconButton name="phone" label={t('call_agent')} onPress={() => openDialer(agent.phone)} />}
      </View>
      {agentQuery.isLoading || payouts.isLoading ? <ActivityIndicator style={styles.message} color="#2563EB" /> :
        agentQuery.isError || payouts.isError ? (
          <Pressable accessibilityRole="button" style={styles.message} onPress={() => {
            void agentQuery.refetch();
            if (agentPayoutsEnabled) void payouts.refetch();
          }}><Text style={styles.link}>{t('error')} · {t('retry')}</Text></Pressable>
        ) : !agent ? <Text style={styles.message}>{t('empty_state')}</Text> : (
          <FlatList data={history} style={styles.grow} contentContainerStyle={styles.list}
            keyExtractor={(payout) => payout.id ?? `${payout.period}:${payout.periodStart}`}
            refreshing={agentQuery.isRefetching || payouts.isRefetching} onRefresh={() => {
              void agentQuery.refetch();
              if (agentPayoutsEnabled) void payouts.refetch();
            }}
            ListHeaderComponent={(
              <View style={styles.group}>
                <View style={styles.card}>
                  <Text style={styles.title}>{text(agent.name, agent.nameHi)}</Text>
                  {!!agent.area && <AddressLine address={text(agent.area, agent.areaHi)} />}
                  {!!agent.phone && <Text style={styles.meta}>{agent.phone}</Text>}
                  {deliveryPlanningEnabled && (
                    <Pressable accessibilityRole="button" style={styles.routeButton} onPress={() => setRouteOpen(true)}>
                      <Text style={styles.link}>{t('delivery_route')} ›</Text>
                    </Pressable>
                  )}
                </View>
                {agentPayoutsEnabled ? (
                  <>
                    <View style={[styles.card, styles.summary]}>
                      <Text style={styles.meta}>{t('agent_salary_paid')}</Text>
                      <Text style={styles.total}>{formatINR(totalPaid)}</Text>
                      <View style={styles.row}>
                        <Text style={styles.meta}>{t('total_agent_paid')}</Text>
                        <Text style={styles.name}>{formatINR(paidThisMonth)}</Text>
                      </View>
                      <Pressable accessibilityRole="button" style={styles.save} onPress={() => setEditor({})}>
                        <Text style={styles.saveText}>{t('record_agent_payment')}</Text>
                      </Pressable>
                    </View>
                    <Text accessibilityRole="header" style={styles.name}>{t('payment_history')}</Text>
                  </>
                ) : <Text style={styles.meta}>{t('agent_payments_unavailable')}</Text>}
              </View>
            )}
            ListEmptyComponent={agentPayoutsEnabled ? <Text style={styles.meta}>{t('no_agent_payments')}</Text> : undefined}
            renderItem={({ item }) => (
              <View style={[styles.card, styles.row]}>
                <View style={[styles.group, styles.grow]}>
                  <Text style={styles.name}>{formatINR(item.amountPaise)}</Text>
                  <Text style={styles.meta}>{t(item.period === 'daily' ? 'daily_payout' : 'monthly_payout')} · {formatPeriod(item)}</Text>
                  {(item.paidOn || item.mode) && (
                    <Text style={styles.meta}>{[
                      item.paidOn ? `${t('agent_paid_on')} ${formatDate(item.paidOn)}` : '',
                      item.mode ? t(`payment_${item.mode}`) : '',
                    ].filter(Boolean).join(' · ')}</Text>
                  )}
                  {!!item.note && <Text style={styles.meta}>{item.note}</Text>}
                </View>
                <IconButton name="edit" label={t('edit_agent_payout')} onPress={() => setEditor({ payout: item })} />
              </View>
            )}
          />
        )}
      {agent && editor && <AgentPaymentSheet agent={agent} payout={editor.payout} onClose={() => setEditor(undefined)} />}
      {routeOpen && <DeliveryRouteSheet agentId={agentId} onClose={() => setRouteOpen(false)} />}
    </SafeAreaView>
  );
}

function formatPeriod(payout: Pick<AgentPayout, 'period' | 'periodStart'>) {
  return payout.period === 'monthly' ? formatMonthYear(payout.periodStart) : formatDate(payout.periodStart);
}

function AgentPaymentSheet({ agent, payout, onClose }: { agent: Agent; payout?: AgentPayout; onClose: () => void }) {
  const { t, text } = useTranslation();
  const save = useSaveAgentPayout();
  const saving = useRef(false);
  const [period, setPeriod] = useState<AgentPayoutPeriod>(payout?.period ?? 'daily');
  const [coveredDate, setCoveredDate] = useState(payout?.periodStart ?? today());
  const [paidOn, setPaidOn] = useState(payout ? payout.paidOn : today());
  const [mode, setMode] = useState<PaymentMode | undefined>(payout ? payout.mode : 'cash');
  const [note, setNote] = useState(payout?.note ?? '');
  const [amount, setAmount] = useState(payout ? (payout.amountPaise / 100).toFixed(2) : '');
  const [picker, setPicker] = useState<'paid' | 'period'>();
  const periodStart = period === 'monthly' ? startOfMonth(coveredDate) : coveredDate;

  async function submit() {
    if (saving.current) return;
    const value = amount.trim().replace(',', '.');
    const amountPaise = toPaise(Number(value));
    if (!/^\d+(\.\d{1,2})?$/.test(value) || !Number.isSafeInteger(amountPaise) || amountPaise <= 0) {
      Alert.alert(t('error'), t('invalid_agent_payout'));
      return;
    }
    saving.current = true;
    try {
      await save.mutateAsync({
        isNew: !payout,
        payout: { id: payout?.id, agentId: agent.id, period, periodStart, amountPaise, paidOn, mode, note: note.trim() || undefined },
      });
      onClose();
    } catch (error) {
      Alert.alert(t('error'), error instanceof Error ? error.message : t('payout_save_failed'));
    } finally {
      saving.current = false;
    }
  }

  const selecting = picker === 'paid' ? paidOn ?? today() : coveredDate;
  return (
    <DeliverySheet title={t(payout ? 'edit_agent_payout' : 'record_agent_payment')}
      onClose={() => { if (!saving.current) { if (picker) setPicker(undefined); else onClose(); } }}>
      <Text style={styles.name}>{text(agent.name, agent.nameHi)}</Text>
      {picker ? (
        <Calendar current={selecting} maxDate={today()} markedDates={{ [selecting]: { selected: true, selectedColor: '#2563EB' } }}
          onDayPress={({ dateString }) => {
            if (picker === 'paid') setPaidOn(dateString);
            else setCoveredDate(dateString);
            setPicker(undefined);
          }} />
      ) : (
        <>
          {!payout && (
            <View style={styles.choices}>
              {periods.map((option) => (
                <Pressable key={option} style={[styles.choice, period === option && styles.selected]} disabled={save.isPending}
                  accessibilityRole="radio" accessibilityState={{ checked: period === option }} onPress={() => setPeriod(option)}>
                  <Text style={styles.link}>{t(option === 'daily' ? 'daily_payout' : 'monthly_payout')}</Text>
                </Pressable>
              ))}
            </View>
          )}
          <Pressable style={styles.input} accessibilityRole="button" disabled={save.isPending || !!payout} onPress={() => setPicker('period')}>
            <Text style={styles.meta}>{t('agent_payment_period')}</Text>
            <Text style={styles.link}>{formatPeriod({ period, periodStart })}{payout ? '' : ' ›'}</Text>
          </Pressable>
          <Pressable style={styles.input} accessibilityRole="button" disabled={save.isPending} onPress={() => setPicker('paid')}>
            <Text style={styles.meta}>{t('agent_paid_on')}</Text>
            <Text style={styles.link}>{paidOn ? formatDate(paidOn) : '—'} ›</Text>
          </Pressable>
          <Text style={styles.meta}>{t('payment_amount')}</Text>
          <TextInput accessibilityLabel={t('payment_amount')} style={styles.input} keyboardType="decimal-pad"
            value={amount} onChangeText={setAmount} editable={!save.isPending} />
          <Text style={styles.meta}>{t('payment_mode')}</Text>
          <View style={styles.choices}>
            {modes.map((option) => (
              <Pressable key={option} accessibilityRole="radio" accessibilityState={{ checked: mode === option }}
                style={[styles.choice, mode === option && styles.selected]} disabled={save.isPending} onPress={() => setMode(option)}>
                <Text style={styles.link}>{t(`payment_${option}`)}</Text>
              </Pressable>
            ))}
          </View>
          <TextInput accessibilityLabel={t('note')} style={styles.input} placeholder={t('note')} placeholderTextColor="#64748B"
            editable={!save.isPending} value={note} onChangeText={setNote} />
          <Pressable accessibilityRole="button" style={styles.save} disabled={save.isPending} onPress={() => void submit()}>
            {save.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>{t('save')}</Text>}
          </Pressable>
        </>
      )}
    </DeliverySheet>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FAFC' },
  grow: { flex: 1, minWidth: 0 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, backgroundColor: '#fff', borderBottomWidth: 1, borderColor: '#E2E8F0' },
  back: { width: 44, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  arrow: { fontSize: 26, color: '#1D4ED8' },
  title: { fontSize: 18, color: '#0F172A', fontWeight: '800' },
  list: { padding: 14, gap: 8 },
  group: { gap: 5 },
  row: { flexDirection: 'row', gap: 8, justifyContent: 'space-between', alignItems: 'center' },
  card: { padding: 12, gap: 5, backgroundColor: '#fff', borderRadius: 10, borderWidth: 1, borderColor: '#E2E8F0' },
  summary: { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0', gap: 8 },
  total: { color: '#065F46', fontSize: 22, fontWeight: '800' },
  name: { color: '#0F172A', fontSize: 15, fontWeight: '700' },
  meta: { color: '#475569', fontSize: 13 },
  link: { color: '#1D4ED8', fontWeight: '700' },
  message: { alignSelf: 'center', margin: 20, color: '#475569' },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  choice: { minHeight: 44, borderRadius: 8, backgroundColor: '#F1F5F9', paddingHorizontal: 10, justifyContent: 'center' },
  selected: { backgroundColor: '#DBEAFE' },
  input: { minHeight: 44, justifyContent: 'center', padding: 9, color: '#0F172A', borderWidth: 1, borderColor: '#94A3B8', borderRadius: 8 },
  save: { minHeight: 44, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1D4ED8' },
  saveText: { color: '#fff', fontWeight: '700' },
  routeButton: { minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center' },
});
