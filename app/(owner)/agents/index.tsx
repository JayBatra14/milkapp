import React, { useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  Modal, TextInput, Alert, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useAgents, useCreateAgent, useDeactivateAgent } from '../../../src/hooks/useAgents';
import { useCustomers } from '../../../src/hooks/useCustomers';
import { Agent } from '../../../src/domain/types';
import { useTranslation } from '../../../src/i18n';

export default function OwnerAgentsScreen() {
  const { t } = useTranslation();
  const { data: agents = [], isLoading } = useAgents();
  const { data: customers = [] } = useCustomers();
  const { mutate: createAgent, isPending: creating } = useCreateAgent();
  const { mutate: deactivateAgent } = useDeactivateAgent();

  const [modalVisible, setModalVisible] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [area, setArea] = useState('');

  function handleAddAgent() {
    if (!name.trim() || !phone.trim() || !area.trim()) {
      Alert.alert('Required', 'Please fill name, phone and area.');
      return;
    }
    createAgent(
      {
        name: name.trim(),
        phone: phone.trim(),
        area: area.trim(),
        isActive: true,
      },
      {
        onSuccess: () => {
          setModalVisible(false);
          setName('');
          setPhone('');
          setArea('');
        },
      },
    );
  }

  function handleDeactivate(agent: Agent) {
    Alert.alert(t('deactivate_agent'), t('deactivate_confirm'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('deactivate_agent'),
        style: 'destructive',
        onPress: () => deactivateAgent(agent.id),
      },
    ]);
  }

  return (
    <SafeAreaView style={styles.safe}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()} style={{ width: 60 }}>
          <Text style={styles.backBtnText}>← {t('back')}</Text>
        </TouchableOpacity>
        <Text style={styles.title}>{t('agents_title')}</Text>
        <TouchableOpacity style={styles.addBtn} onPress={() => setModalVisible(true)}>
          <Text style={styles.addBtnText}>+ {t('add')}</Text>
        </TouchableOpacity>
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#2563EB" />
        </View>
      ) : (
        <FlatList
          data={agents}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => {
            const assignedCount = customers.filter((c) => c.agentId === item.id).length;
            return (
              <View style={[styles.card, !item.isActive && styles.cardInactive]}>
                <View style={styles.cardHeader}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>{item.name[0]}</Text>
                  </View>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={styles.name}>{item.name}</Text>
                    <Text style={styles.area}>📍 {item.area}</Text>
                    <Text style={styles.phone}>📞 {item.phone}</Text>
                  </View>
                  <View style={styles.statusBadge}>
                    <Text style={[styles.statusText, { color: item.isActive ? '#065F46' : '#991B1B' }]}>
                      {item.isActive ? 'Active' : 'Inactive'}
                    </Text>
                  </View>
                </View>

                <View style={styles.cardFooter}>
                  <Text style={styles.customersCount}>
                    👥 {assignedCount} assigned customers
                  </Text>
                  {item.isActive ? (
                    <TouchableOpacity
                      style={styles.deactivateBtn}
                      onPress={() => handleDeactivate(item)}
                    >
                      <Text style={styles.deactivateBtnText}>{t('deactivate_agent')}</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>
            );
          }}
        />
      )}

      {/* Add Agent Modal */}
      <Modal visible={modalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>{t('add_agent')}</Text>

            <Text style={styles.label}>{t('agent_name')}</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Rahul Sharma"
              value={name}
              onChangeText={setName}
            />

            <Text style={styles.label}>{t('agent_phone')}</Text>
            <TextInput
              style={styles.input}
              placeholder="10-digit mobile number"
              keyboardType="phone-pad"
              value={phone}
              onChangeText={setPhone}
            />

            <Text style={styles.label}>{t('agent_area')}</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Khandari, Agra"
              value={area}
              onChangeText={setArea}
            />

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 20 }}>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: '#E2E8F0' }]}
                onPress={() => setModalVisible(false)}
              >
                <Text style={{ fontWeight: '600', color: '#334155' }}>{t('cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: '#2563EB' }]}
                onPress={handleAddAgent}
                disabled={creating}
              >
                {creating ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={{ fontWeight: '700', color: '#fff' }}>{t('save')}</Text>
                )}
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
    paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  backBtnText: { fontSize: 16, color: '#2563EB', fontWeight: '600' },
  title: { fontSize: 18, fontWeight: '700', color: '#0F172A' },
  addBtn: { backgroundColor: '#2563EB', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  addBtnText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  list: { padding: 16, gap: 12 },
  card: {
    backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16,
    borderWidth: 1, borderColor: '#E2E8F0',
  },
  cardInactive: { opacity: 0.6 },
  cardHeader: { flexDirection: 'row', alignItems: 'center' },
  avatar: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: '#2563EB',
    justifyContent: 'center', alignItems: 'center',
  },
  avatarText: { color: '#fff', fontSize: 18, fontWeight: '700' },
  name: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
  area: { fontSize: 13, color: '#64748B', marginTop: 2 },
  phone: { fontSize: 12, color: '#94A3B8', marginTop: 2 },
  statusBadge: { backgroundColor: '#F1F5F9', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  statusText: { fontSize: 11, fontWeight: '700' },
  cardFooter: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#F1F5F9',
  },
  customersCount: { fontSize: 13, color: '#475569', fontWeight: '500' },
  deactivateBtn: { paddingVertical: 4, paddingHorizontal: 8 },
  deactivateBtnText: { fontSize: 12, color: '#DC2626', fontWeight: '600' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20 },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#0F172A', marginBottom: 14 },
  label: { fontSize: 13, fontWeight: '600', color: '#475569', marginTop: 10, marginBottom: 4 },
  input: {
    borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10,
    padding: 10, fontSize: 14, backgroundColor: '#F8FAFC',
  },
  modalBtn: { flex: 1, paddingVertical: 14, borderRadius: 10, alignItems: 'center' },
});
