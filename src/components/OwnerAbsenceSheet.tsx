import { useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Calendar } from 'react-native-calendars';
import { formatDate, today } from '../domain/dates';
import type { Agent, Customer } from '../domain/types';
import { useCreateHoliday } from '../hooks/useHolidays';
import { ownerLeavesCanApproveOnCreate, useRequestLeave } from '../hooks/useLeaves';
import { useTranslation } from '../i18n';
import { CustomerSearchInput } from './CustomerSearchInput';
import { DeliverySheet } from './DeliverySheets';

type Props = ({ kind: 'agent'; agents: Agent[] } | { kind: 'customer'; customers: Customer[] }) & { onClose: () => void };

export function OwnerAbsenceSheet(props: Props) {
  const { t } = useTranslation();
  const initialDate = today();
  const [personId, setPersonId] = useState('');
  const [substituteId, setSubstituteId] = useState('');
  const [start, setStart] = useState(initialDate);
  const [end, setEnd] = useState(initialDate);
  const [note, setNote] = useState('');
  const [search, setSearch] = useState('');
  const [picker, setPicker] = useState<'person' | 'substitute' | 'start' | 'end'>();
  const createHoliday = useCreateHoliday();
  const createLeave = useRequestLeave();
  const busy = useRef(false);
  const saving = createHoliday.isPending || createLeave.isPending;
  const agentLeave = props.kind === 'agent';
  const canChooseSubstitute = agentLeave && ownerLeavesCanApproveOnCreate;
  const people = props.kind === 'agent' ? props.agents.filter((agent) => agent.isActive && !agent.isArchived) : props.customers;
  const selected = people.find((person) => person.id === personId);
  const substitute = people.find((person) => person.id === substituteId);
  const approveOnCreate = canChooseSubstitute && !!substitute;
  const title = t(agentLeave ? 'add_agent_leave' : 'add_customer_holiday');
  const chooseLabel = t(agentLeave ? 'select_agent' : 'select_holiday_customer');

  function open(kind: typeof picker) {
    setSearch('');
    setPicker(kind);
  }

  async function save() {
    if (!selected || busy.current) return;
    busy.current = true;
    try {
      if (agentLeave) {
        await createLeave.mutateAsync({
          agentId: personId, startDate: start, endDate: end, reason: note.trim(),
          status: approveOnCreate ? 'approved' : 'pending',
          ...(approveOnCreate ? { substituteAgentId: substituteId } : {}),
        });
      } else {
        await createHoliday.mutateAsync({ customerId: personId, startDate: start, endDate: end, note: note.trim() || undefined });
      }
      props.onClose();
    } catch (error) {
      Alert.alert(t('error'), error instanceof Error ? error.message : t('retry'));
    } finally {
      busy.current = false;
    }
  }

  const personPicker = picker === 'person' || picker === 'substitute';
  const calendarDate = picker === 'end' ? end : start;
  const visiblePeople = people.filter((person) => (picker !== 'substitute' || person.id !== personId) &&
    (person.name.toLowerCase().includes(search.trim().toLowerCase()) || person.phone.includes(search.trim())));

  return (
    <DeliverySheet title={personPicker ? (picker === 'person' ? chooseLabel : t('substitute_agent')) :
      picker ? t(picker === 'start' ? 'vacation_start' : 'vacation_end') : title}
      onClose={() => { if (!busy.current) { if (picker) setPicker(undefined); else props.onClose(); } }}>
      {personPicker ? (
        <>
          {agentLeave ? (
            <TextInput accessibilityLabel={t('search')} style={[styles.field, styles.input]}
              placeholder={t('search')} placeholderTextColor="#64748B" value={search} onChangeText={setSearch} />
          ) : <CustomerSearchInput value={search} onChangeText={setSearch} />}
          {visiblePeople.map((person) => (
            <Pressable accessibilityRole="button" key={person.id} style={styles.field} onPress={() => {
              if (picker === 'substitute') setSubstituteId(person.id);
              else {
                setPersonId(person.id);
                if (substituteId === person.id) setSubstituteId('');
              }
              setPicker(undefined);
            }}>
              <Text style={styles.link}>{person.name}</Text>
            </Pressable>
          ))}
          {!visiblePeople.length && <Text style={styles.label}>{t('empty_state')}</Text>}
        </>
      ) : picker ? (
        <Calendar current={calendarDate} minDate={picker === 'end' ? start : initialDate}
          markedDates={{ [calendarDate]: { selected: true, selectedColor: '#2563EB' } }}
          onDayPress={({ dateString }) => {
            if (picker === 'end') setEnd(dateString);
            else {
              setStart(dateString);
              if (end < dateString) setEnd(dateString);
            }
            setPicker(undefined);
          }} />
      ) : (
        <>
          <Pressable accessibilityRole="button" style={styles.field} disabled={saving} onPress={() => open('person')}>
            <Text style={styles.label}>{chooseLabel}</Text>
            <Text style={styles.link}>{selected?.name ?? '—'} ›</Text>
          </Pressable>
          <View style={styles.row}>
            {(['start', 'end'] as const).map((kind) => (
              <Pressable accessibilityRole="button" key={kind} style={[styles.field, styles.column]} disabled={saving} onPress={() => open(kind)}>
                <Text style={styles.label}>{t(kind === 'start' ? 'vacation_start' : 'vacation_end')}</Text>
                <Text style={styles.link}>{formatDate(kind === 'start' ? start : end)}</Text>
              </Pressable>
            ))}
          </View>
          {canChooseSubstitute && (
            <>
              <Pressable accessibilityRole="button" style={styles.field} disabled={saving || !selected} onPress={() => open('substitute')}>
                <Text style={styles.label}>{t('substitute_agent')}</Text>
                <Text style={styles.link}>{substitute?.name ?? '—'} ›</Text>
              </Pressable>
              {!substitute && <Text style={styles.label}>{t('owner_leave_substitute_hint')}</Text>}
            </>
          )}
          <TextInput accessibilityLabel={t('note')} style={[styles.field, styles.input]} placeholder={t('note')}
            placeholderTextColor="#64748B" editable={!saving} value={note} onChangeText={setNote} />
          <Pressable accessibilityRole="button" style={[styles.save, !selected && styles.disabled]}
            disabled={saving || !selected} onPress={() => void save()}>
            {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>{t('save')}</Text>}
          </Pressable>
        </>
      )}
    </DeliverySheet>
  );
}

const styles = StyleSheet.create({
  field: { minHeight: 44, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, justifyContent: 'center', padding: 9 },
  row: { flexDirection: 'row', gap: 8 },
  column: { flex: 1 },
  label: { color: '#475569', fontSize: 13 },
  link: { color: '#1D4ED8', fontWeight: '700' },
  input: { color: '#0F172A' },
  save: { minHeight: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1D4ED8', borderRadius: 8 },
  saveText: { color: '#fff', fontWeight: '700' },
  disabled: { opacity: 0.5 },
});
