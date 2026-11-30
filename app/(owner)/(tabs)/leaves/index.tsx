import React, { useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  Modal, Alert, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useLeaves, useApproveLeave, useRejectLeave } from '../../../../src/hooks/useLeaves';
import { useAgents } from '../../../../src/hooks/useAgents';
import { AgentLeave } from '../../../../src/domain/types';
import { formatDate } from '../../../../src/domain/dates';
import { useTranslation } from '../../../../src/i18n';

export default function OwnerLeavesScreen() {
  const { t } = useTranslation();
  const { data: leaves = [], isLoading } = useLeaves();
  const { data: agents = [] } = useAgents();
  const { mutate: approveLeave, isPending: approving } = useApproveLeave();
  const { mutate: rejectLeave } = useRejectLeave();

  const [substituteModalVisible, setSubstituteModalVisible] = useState(false);
  const [selectedLeave, setSelectedLeave] = useState<AgentLeave | null>(null);
  const [selectedSubstituteId, setSelectedSubstituteId] = useState<string>('');

  const agentMap = new Map(agents.map((a) => [a.id, a]));

  function handleOpenApprove(leave: AgentLeave) {
    setSelectedLeave(leave);
    // Suggest first other active agent as substitute
    const otherAgent = agents.find((a) => a.id !== leave.agentId && a.isActive);
    setSelectedSubstituteId(otherAgent?.id ?? '');
    setSubstituteModalVisible(true);
  }

  function handleConfirmApprove() {
    if (!selectedLeave || !selectedSubstituteId) {
      Alert.alert('Required', 'Please choose a substitute agent.');
      return;
    }
    approveLeave(
      { id: selectedLeave.id, substituteAgentId: selectedSubstituteId },
      {
        onError: (error) => Alert.alert('Unable to approve leave', error.message),
        onSuccess: () => {
          setSubstituteModalVisible(false);
          setSelectedLeave(null);
          Alert.alert('Leave Approved', `Assigned ${agentMap.get(selectedSubstituteId)?.name} as substitute. Their Today deliveries will update automatically.`);
        },
      },
    );
  }

  function handleReject(leave: AgentLeave) {
    Alert.alert('Reject Leave', 'Are you sure you want to reject this leave request?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Reject', style: 'destructive', onPress: () => rejectLeave(leave.id) },
    ]);
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safe}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()} style={{ width: 60 }}>
          <Text style={styles.backBtnText}>← {t('back')}</Text>
        </TouchableOpacity>
        <Text style={styles.title}>{t('leaves_title')}</Text>
        <View style={{ width: 60 }} />
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#2563EB" />
        </View>
      ) : (
        <FlatList
          data={leaves}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => {
            const agent = agentMap.get(item.agentId);
            const substitute = item.substituteAgentId ? agentMap.get(item.substituteAgentId) : null;
            const isPending = item.status === 'pending';

            return (
              <View style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.agentName}>{agent?.name ?? item.agentId}</Text>
                    <Text style={styles.dates}>
                      📅 {formatDate(item.startDate)} - {formatDate(item.endDate)}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.statusBadge,
                      item.status === 'approved' && { backgroundColor: '#D1FAE5' },
                      item.status === 'rejected' && { backgroundColor: '#FEE2E2' },
                      item.status === 'pending' && { backgroundColor: '#FEF3C7' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusText,
                        item.status === 'approved' && { color: '#065F46' },
                        item.status === 'rejected' && { color: '#991B1B' },
                        item.status === 'pending' && { color: '#92400E' },
                      ]}
                    >
                      {item.status.toUpperCase()}
                    </Text>
                  </View>
                </View>

                <Text style={styles.reason}>Reason: {item.reason}</Text>

                {substitute ? (
                  <Text style={styles.substituteText}>
                    Substitute: <Text style={{ fontWeight: '700' }}>{substitute.name}</Text>
                  </Text>
                ) : null}

                {isPending ? (
                  <View style={styles.actionRow}>
                    <TouchableOpacity
                      style={[styles.actionBtn, styles.approveBtn]}
                      onPress={() => handleOpenApprove(item)}
                    >
                      <Text style={styles.approveBtnText}>✓ {t('approve_leave')}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.actionBtn, styles.rejectBtn]}
                      onPress={() => handleReject(item)}
                    >
                      <Text style={styles.rejectBtnText}>✕ {t('reject_leave')}</Text>
                    </TouchableOpacity>
                  </View>
                ) : null}
              </View>
            );
          }}
          ListEmptyComponent={
            <Text style={styles.emptyText}>No leave requests recorded.</Text>
          }
        />
      )}

      {/* Substitute Picker Modal */}
      <Modal visible={substituteModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Select Substitute Agent</Text>
            <Text style={{ fontSize: 13, color: '#64748B', marginBottom: 14 }}>
              Deliveries during this leave will be reassigned to the chosen substitute automatically.
            </Text>

            {agents
              .filter((a) => a.id !== selectedLeave?.agentId && a.isActive)
              .map((ag) => (
                <TouchableOpacity
                  key={ag.id}
                  style={[styles.substituteRow, selectedSubstituteId === ag.id && styles.substituteRowActive]}
                  onPress={() => setSelectedSubstituteId(ag.id)}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.substituteName}>{ag.name}</Text>
                    <Text style={styles.substituteArea}>📍 {ag.area}</Text>
                  </View>
                  <Text style={{ fontSize: 18 }}>{selectedSubstituteId === ag.id ? '🔘' : '⚪'}</Text>
                </TouchableOpacity>
              ))}

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 20 }}>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: '#E2E8F0' }]}
                onPress={() => setSubstituteModalVisible(false)}
              >
                <Text style={{ fontWeight: '600', color: '#334155' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: '#10B981' }]}
                onPress={handleConfirmApprove}
                disabled={approving}
              >
                {approving ? <ActivityIndicator color="#fff" /> : <Text style={{ fontWeight: '700', color: '#fff' }}>Confirm & Approve</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F8FAFC' },
  topBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12, backgroundColor: '#FFFFFF',
    borderBottomWidth: 1, borderBottomColor: '#E2E8F0',
  },
  backBtnText: { fontSize: 16, color: '#2563EB', fontWeight: '600' },
  title: { fontSize: 18, fontWeight: '700', color: '#0F172A' },
  list: { padding: 16, gap: 12 },
  card: {
    backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16,
    borderWidth: 1, borderColor: '#E2E8F0',
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  agentName: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
  dates: { fontSize: 13, color: '#64748B', marginTop: 2 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  statusText: { fontSize: 11, fontWeight: '800' },
  reason: { fontSize: 14, color: '#334155', marginTop: 8 },
  substituteText: { fontSize: 13, color: '#2563EB', marginTop: 6 },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  actionBtn: { flex: 1, paddingVertical: 10, borderRadius: 8, alignItems: 'center' },
  approveBtn: { backgroundColor: '#10B981' },
  approveBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  rejectBtn: { backgroundColor: '#FEE2E2', borderWidth: 1, borderColor: '#FCA5A5' },
  rejectBtnText: { color: '#DC2626', fontWeight: '700', fontSize: 14 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyText: { textAlign: 'center', color: '#94A3B8', marginTop: 30, fontSize: 14 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20 },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#0F172A' },
  substituteRow: {
    flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 10,
    borderWidth: 1, borderColor: '#E2E8F0', marginTop: 8,
  },
  substituteRowActive: { borderColor: '#10B981', backgroundColor: '#ECFDF5' },
  substituteName: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  substituteArea: { fontSize: 12, color: '#64748B', marginTop: 1 },
  modalBtn: { flex: 1, paddingVertical: 14, borderRadius: 10, alignItems: 'center' },
});
