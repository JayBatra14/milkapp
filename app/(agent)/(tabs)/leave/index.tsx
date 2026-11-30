import React, { useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TextInput,
  TouchableOpacity, Alert, ActivityIndicator, Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Calendar } from 'react-native-calendars';
import { useAuthStore } from '../../../../src/store/authStore';
import { useLeavesByAgent, useRequestLeave } from '../../../../src/hooks/useLeaves';
import { useAgents } from '../../../../src/hooks/useAgents';
import { formatDate, addDays, today } from '../../../../src/domain/dates';
import { useTranslation } from '../../../../src/i18n';

export default function AgentLeaveScreen() {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const agentId = user?.agentId ?? 'agent-1';

  const { data: leaves = [], isLoading } = useLeavesByAgent(agentId);
  const { data: agents = [] } = useAgents();
  const { mutate: requestLeave, isPending: submitting } = useRequestLeave();

  const [startDate, setStartDate] = useState(addDays(today(), 2));
  const [endDate, setEndDate] = useState(addDays(today(), 3));
  const [reason, setReason] = useState('');
  const [calendarTarget, setCalendarTarget] = useState<'start' | 'end' | null>(null);

  const agentMap = new Map(agents.map((a) => [a.id, a]));

  function handleSubmit() {
    if (!startDate || !endDate || !reason.trim()) {
      Alert.alert('Required', 'Please fill in from date, to date and reason.');
      return;
    }
    requestLeave(
      {
        agentId,
        startDate,
        endDate,
        reason: reason.trim(),
        status: 'pending',
      },
      {
        onError: (error) => Alert.alert('Unable to submit leave', error.message),
        onSuccess: () => {
          Alert.alert('Submitted', 'Your leave request has been submitted for owner approval.');
          setReason('');
        },
      },
    );
  }

  function getStatusStyle(status: string) {
    switch (status) {
      case 'approved':
        return { bg: '#D1FAE5', color: '#065F46' };
      case 'rejected':
        return { bg: '#FEE2E2', color: '#991B1B' };
      default:
        return { bg: '#FEF3C7', color: '#92400E' };
    }
  }

  const activeDateValue = calendarTarget === 'start' ? startDate : endDate;

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.title}>{t('leave_title')}</Text>
      </View>

      <FlatList
        data={leaves}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={
          <View style={styles.formCard}>
            <Text style={styles.formTitle}>📝 {t('request_leave')}</Text>

            {/* Date Pickers Row */}
            <View style={styles.datePickerRow}>
              <View style={styles.dateCol}>
                <Text style={styles.fieldLabel}>{t('from_date')}</Text>
                <TouchableOpacity
                  style={styles.dateSelectBtn}
                  onPress={() => setCalendarTarget('start')}
                  activeOpacity={0.7}
                >
                  <Text style={styles.dateSelectText}>
                    📅 {startDate}
                  </Text>
                  <Text style={styles.dateSelectSub}>
                    {formatDate(startDate)}
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={styles.dateCol}>
                <Text style={styles.fieldLabel}>{t('to_date')}</Text>
                <TouchableOpacity
                  style={styles.dateSelectBtn}
                  onPress={() => setCalendarTarget('end')}
                  activeOpacity={0.7}
                >
                  <Text style={styles.dateSelectText}>
                    📅 {endDate}
                  </Text>
                  <Text style={styles.dateSelectSub}>
                    {formatDate(endDate)}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            <Text style={styles.fieldLabel}>{t('reason')}</Text>
            <TextInput
              style={[styles.input, { height: 70 }]}
              value={reason}
              onChangeText={setReason}
              placeholder="e.g. Out of town for personal work"
              multiline
            />

            <TouchableOpacity
              style={styles.submitBtn}
              onPress={handleSubmit}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.submitBtnText}>{t('request_leave')}</Text>
              )}
            </TouchableOpacity>

            <Text style={styles.historyTitle}>📋 My Leave History</Text>
          </View>
        }
        renderItem={({ item }) => {
          const badge = getStatusStyle(item.status);
          const substitute = item.substituteAgentId ? agentMap.get(item.substituteAgentId) : null;

          return (
            <View style={styles.leaveCard}>
              <View style={styles.leaveHeader}>
                <Text style={styles.leaveDates}>
                  📅 {formatDate(item.startDate)} - {formatDate(item.endDate)}
                </Text>
                <View style={[styles.badge, { backgroundColor: badge.bg }]}>
                  <Text style={[styles.badgeText, { color: badge.color }]}>
                    {t(`leave_status_${item.status}` as any)}
                  </Text>
                </View>
              </View>

              <Text style={styles.leaveReason}>{item.reason}</Text>

              {substitute ? (
                <Text style={styles.substituteText}>
                  Substitute: <Text style={{ fontWeight: '700' }}>{substitute.name}</Text>
                </Text>
              ) : null}
            </View>
          );
        }}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={styles.emptyText}>No leave requests recorded.</Text>
        }
      />

      {/* Calendar Picker Modal */}
      <Modal
        visible={calendarTarget !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setCalendarTarget(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {calendarTarget === 'start' ? `Select ${t('from_date')}` : `Select ${t('to_date')}`}
              </Text>
              <TouchableOpacity onPress={() => setCalendarTarget(null)}>
                <Text style={styles.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            <Calendar
              current={activeDateValue}
              minDate={calendarTarget === 'end' ? startDate : today()}
              onDayPress={(day) => {
                if (calendarTarget === 'start') {
                  setStartDate(day.dateString);
                  if (endDate < day.dateString) {
                    setEndDate(day.dateString);
                  }
                } else {
                  setEndDate(day.dateString);
                }
                setCalendarTarget(null);
              }}
              markedDates={{
                [activeDateValue]: {
                  selected: true,
                  selectedColor: '#2563EB',
                },
              }}
              theme={{
                todayTextColor: '#2563EB',
                arrowColor: '#2563EB',
                selectedDayBackgroundColor: '#2563EB',
              }}
            />

            <TouchableOpacity
              style={styles.modalCancelBtn}
              onPress={() => setCalendarTarget(null)}
            >
              <Text style={styles.modalCancelText}>{t('cancel')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 },
  title: { fontSize: 24, fontWeight: '800', color: '#0F172A' },
  list: { padding: 20, gap: 12 },
  formCard: {
    backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16,
    borderWidth: 1, borderColor: '#E2E8F0', marginBottom: 12,
  },
  formTitle: { fontSize: 17, fontWeight: '700', color: '#0F172A', marginBottom: 12 },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: '#475569', marginTop: 10, marginBottom: 4 },
  datePickerRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  dateCol: { flex: 1 },
  dateSelectBtn: {
    borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10,
    padding: 10, backgroundColor: '#F8FAFC',
  },
  dateSelectText: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  dateSelectSub: { fontSize: 11, color: '#64748B', marginTop: 2 },
  input: {
    borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10,
    padding: 10, fontSize: 14, backgroundColor: '#F8FAFC', color: '#0F172A',
  },
  submitBtn: {
    backgroundColor: '#2563EB', borderRadius: 10, paddingVertical: 14,
    alignItems: 'center', marginTop: 16,
  },
  submitBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  historyTitle: { fontSize: 17, fontWeight: '700', color: '#0F172A', marginTop: 24, marginBottom: 4 },
  leaveCard: {
    backgroundColor: '#FFFFFF', borderRadius: 12, padding: 14,
    borderWidth: 1, borderColor: '#E2E8F0',
  },
  leaveHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  leaveDates: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  badge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 20 },
  badgeText: { fontSize: 12, fontWeight: '700' },
  leaveReason: { fontSize: 14, color: '#475569', marginTop: 6 },
  substituteText: { fontSize: 13, color: '#2563EB', marginTop: 6 },
  emptyText: { textAlign: 'center', color: '#94A3B8', marginTop: 16 },
  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center', alignItems: 'center', padding: 20,
  },
  modalContent: {
    backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, width: '100%', maxWidth: 360,
  },
  modalHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12,
  },
  modalTitle: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
  modalCloseText: { fontSize: 18, color: '#64748B', padding: 4 },
  modalCancelBtn: {
    marginTop: 12, paddingVertical: 10, alignItems: 'center',
    borderTopWidth: 1, borderTopColor: '#E2E8F0',
  },
  modalCancelText: { fontSize: 14, color: '#64748B', fontWeight: '600' },
});
