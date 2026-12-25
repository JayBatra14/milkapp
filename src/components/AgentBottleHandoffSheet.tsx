import { useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Calendar } from 'react-native-calendars';
import { parseBottleCount, type AgentBottleHandoff } from '../domain/bottles';
import { formatDate, today } from '../domain/dates';
import type { Agent, DateString } from '../domain/types';
import { useSaveAgentBottleHandoff } from '../hooks/useBottles';
import { useTranslation } from '../i18n';
import { DeliverySheet } from './DeliverySheets';

export function AgentBottleHandoffSheet({ agent, initialDate, handoffs, onClose, onSaved }: {
  agent: Agent; initialDate: DateString; handoffs: AgentBottleHandoff[];
  onClose: () => void; onSaved: (date: DateString) => void;
}) {
  const { t, text } = useTranslation();
  const save = useSaveAgentBottleHandoff();
  const busy = useRef(false);
  const [date, setDate] = useState(initialDate);
  const [dateOpen, setDateOpen] = useState(false);
  const recorded = handoffs.find((entry) => entry.agentId === agent.id && entry.date === date);
  const [given, setGiven] = useState(String(recorded?.given ?? 0));
  const [returned, setReturned] = useState(String(recorded?.returned ?? 0));

  function selectDate(value: DateString) {
    const entry = handoffs.find((handoff) => handoff.agentId === agent.id && handoff.date === value);
    setDate(value);
    setGiven(String(entry?.given ?? 0));
    setReturned(String(entry?.returned ?? 0));
    setDateOpen(false);
  }

  async function submit() {
    if (busy.current) return;
    const givenCount = parseBottleCount(given);
    const returnedCount = parseBottleCount(returned);
    if (givenCount === undefined || returnedCount === undefined) {
      Alert.alert(t('error'), t('agent_bottles_invalid'));
      return;
    }
    busy.current = true;
    try {
      await save.mutateAsync({ agentId: agent.id, date, given: givenCount, returned: returnedCount });
      onSaved(date);
    } catch (error) {
      Alert.alert(t('error'), error instanceof Error ? error.message : t('retry'));
    } finally {
      busy.current = false;
    }
  }

  return (
    <DeliverySheet title={t('agent_bottles_record')} onClose={() => { if (!busy.current) onClose(); }}>
      <Text style={styles.agent}>{text(agent.name, agent.nameHi)}</Text>
      <Text style={styles.label}>{t('agent_bottles_daily_hint')}</Text>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: dateOpen }} disabled={save.isPending}
        style={styles.date} onPress={() => setDateOpen(!dateOpen)}>
        <Text style={styles.link}>{formatDate(date)} ▾</Text>
      </Pressable>
      {dateOpen && <Calendar initialDate={date} maxDate={today()} markedDates={{ [date]: { selected: true } }}
        onDayPress={({ dateString }) => selectDate(dateString)} />}
      <View style={styles.fields}>
        {([
          ['agent_bottles_given', given, setGiven],
          ['agent_bottles_returned', returned, setReturned],
        ] as const).map(([label, value, setValue]) => (
          <View style={styles.field} key={label}>
            <Text style={styles.label}>{t(label)}</Text>
            <TextInput style={styles.input} accessibilityLabel={t(label)} value={value} onChangeText={setValue}
              keyboardType="number-pad" selectTextOnFocus editable={!save.isPending} />
          </View>
        ))}
      </View>
      <Pressable accessibilityRole="button" disabled={save.isPending} style={styles.save} onPress={() => void submit()}>
        {save.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>{t('save')}</Text>}
      </Pressable>
    </DeliverySheet>
  );
}

const styles = StyleSheet.create({
  agent: { color: '#0F172A', fontSize: 16, fontWeight: '800' },
  label: { color: '#475569', fontSize: 13 },
  date: { minHeight: 44, paddingHorizontal: 12, justifyContent: 'center', backgroundColor: '#EFF6FF', borderRadius: 9 },
  link: { color: '#1D4ED8', fontWeight: '700' },
  fields: { flexDirection: 'row', gap: 10 },
  field: { flex: 1, gap: 5 },
  input: { minHeight: 44, paddingHorizontal: 12, borderWidth: 1, borderColor: '#94A3B8', borderRadius: 8, color: '#0F172A' },
  save: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 8, backgroundColor: '#1D4ED8' },
  saveText: { color: '#fff', fontWeight: '700' },
});
