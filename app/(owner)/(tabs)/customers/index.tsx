import React, { useState, useMemo } from 'react';
import {
  View, Text, StyleSheet, FlatList, TextInput,
  TouchableOpacity, Modal, Alert, ActivityIndicator, ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { CustomerSearchInput } from '../../../../src/components/CustomerSearchInput';
import { BottleCounts } from '../../../../src/components/BottleCounts';
import { EditBottleBalanceSheet } from '../../../../src/components/EditBottleBalanceSheet';
import { IconButton } from '../../../../src/components/ActionIcon';
import { CustomerMapButton } from '../../../../src/components/CustomerMapButton';
import { matchesCustomerSearch } from '../../../../src/domain/deliveries';
import { useCustomers, useCreateCustomer, useStopCustomer, useRestartCustomer, useBulkAssignAgent } from '../../../../src/hooks/useCustomers';
import { useAgents } from '../../../../src/hooks/useAgents';
import { useBottleBalances } from '../../../../src/hooks/useBottles';
import { Customer } from '../../../../src/domain/types';
import { formatINR } from '../../../../src/domain/money';
import { useTranslation } from '../../../../src/i18n';

export default function OwnerCustomersScreen() {
  const { t } = useTranslation();
  const { data: customers = [], isLoading } = useCustomers();
  const { data: agents = [] } = useAgents();
  const { data: bottleBalances } = useBottleBalances();
  const [bottleCustomer, setBottleCustomer] = useState<Customer>();
  const { mutate: createCustomer, isPending: creating } = useCreateCustomer();
  const { mutate: stopCustomer } = useStopCustomer();
  const { mutate: restartCustomer } = useRestartCustomer();
  const { mutate: bulkAssignAgent } = useBulkAssignAgent();

  const [search, setSearch] = useState('');
  const [selectedAgentFilter, setSelectedAgentFilter] = useState<string>('all');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<'all' | 'active' | 'stopped'>('all');

  // Add Customer modal
  const [addModalVisible, setAddModalVisible] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [landmark, setLandmark] = useState('');
  const [assignedAgentId, setAssignedAgentId] = useState(agents[0]?.id ?? 'agent-1');
  const [openingBalanceRupees, setOpeningBalanceRupees] = useState('');

  // Bulk Assign modal
  const [bulkModalVisible, setBulkModalVisible] = useState(false);
  const [selectedCustomerIds, setSelectedCustomerIds] = useState<string[]>([]);
  const [bulkTargetAgentId, setBulkTargetAgentId] = useState(agents[0]?.id ?? 'agent-1');

  const assignableAgents = agents.filter((agent) => !agent.isArchived);
  const agentMap = useMemo(() => new Map(agents.map((a) => [a.id, a])), [agents]);

  const filteredCustomers = useMemo(() => {
    const addressSearch = search.trim().toLowerCase();
    return customers.filter((c) => {
      const matchSearch = matchesCustomerSearch(c, search) || c.address.toLowerCase().includes(addressSearch);
      const matchAgent = selectedAgentFilter === 'all' || c.agentId === selectedAgentFilter;
      const matchStatus = selectedStatusFilter === 'all' || c.status === selectedStatusFilter;
      return matchSearch && matchAgent && matchStatus;
    });
  }, [customers, search, selectedAgentFilter, selectedStatusFilter]);

  function handleCreateCustomer() {
    if (!name.trim() || !phone.trim() || !address.trim()) {
      Alert.alert('Required', 'Please fill name, phone and address.');
      return;
    }
    if (!assignableAgents.some((agent) => agent.id === assignedAgentId)) {
      Alert.alert(t('error'), t('select_agent'));
      return;
    }
    const obPaise = openingBalanceRupees ? Math.round(parseFloat(openingBalanceRupees) * 100) : 0;
    createCustomer(
      {
        name: name.trim(),
        phone: phone.trim(),
        address: address.trim(),
        landmark: landmark.trim() || undefined,
        agentId: assignedAgentId,
        status: 'active',
        openingBalancePaise: obPaise,
        openingBalanceDate: new Date().toISOString().slice(0, 10),
      },
      {
        onSuccess: () => {
          setAddModalVisible(false);
          setName('');
          setPhone('');
          setAddress('');
          setLandmark('');
          setOpeningBalanceRupees('');
        },
        onError: (error) => Alert.alert(t('error'), error.message),
      },
    );
  }

  function handleToggleStop(c: Customer) {
    if (c.status === 'active') {
      Alert.alert(t('stop_customer'), t('stop_confirm'), [
        { text: t('cancel'), style: 'cancel' },
        { text: t('stop_customer'), style: 'destructive', onPress: () => stopCustomer(c.id) },
      ]);
    } else {
      restartCustomer(c.id);
    }
  }

  function handleConfirmBulkAssign() {
    if (selectedCustomerIds.length === 0) {
      Alert.alert('Select Customers', 'Please select at least one customer.');
      return;
    }
    if (!assignableAgents.some((agent) => agent.id === bulkTargetAgentId)) {
      Alert.alert(t('error'), t('select_agent'));
      return;
    }
    bulkAssignAgent(
      { customerIds: selectedCustomerIds, agentId: bulkTargetAgentId },
      {
        onSuccess: () => {
          setBulkModalVisible(false);
          setSelectedCustomerIds([]);
          Alert.alert('Updated', `Assigned ${selectedCustomerIds.length} customer(s) to ${agentMap.get(bulkTargetAgentId)?.name}`);
        },
        onError: (error) => Alert.alert(t('error'), error.message),
      },
    );
  }

  function toggleSelectCustomer(id: string) {
    setSelectedCustomerIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safe}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>{t('customers_title')}</Text>
          <Text style={styles.subtitle}>{customers.length} total customers</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TouchableOpacity style={styles.bulkBtn} onPress={() => { setBulkTargetAgentId(assignableAgents[0]?.id ?? ''); setBulkModalVisible(true); }}>
            <Text style={styles.bulkBtnText}>Assign</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.addBtn} onPress={() => { setAssignedAgentId(assignableAgents[0]?.id ?? ''); setAddModalVisible(true); }}>
            <Text style={styles.addBtnText}>+ {t('add')}</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Search Input */}
      <View style={styles.searchBox}>
        <CustomerSearchInput includeAddress value={search} onChangeText={setSearch} />
      </View>

      {/* Filter Tabs */}
      <View style={styles.filtersRow}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          <TouchableOpacity
            style={[styles.filterChip, selectedStatusFilter === 'all' && styles.filterChipActive]}
            onPress={() => setSelectedStatusFilter('all')}
          >
            <Text style={[styles.filterChipText, selectedStatusFilter === 'all' && styles.filterChipTextActive]}>
              All ({customers.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterChip, selectedStatusFilter === 'active' && styles.filterChipActive]}
            onPress={() => setSelectedStatusFilter('active')}
          >
            <Text style={[styles.filterChipText, selectedStatusFilter === 'active' && styles.filterChipTextActive]}>
              Active ({customers.filter((c) => c.status === 'active').length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterChip, selectedStatusFilter === 'stopped' && styles.filterChipActive]}
            onPress={() => setSelectedStatusFilter('stopped')}
          >
            <Text style={[styles.filterChipText, selectedStatusFilter === 'stopped' && styles.filterChipTextActive]}>
              Stopped ({customers.filter((c) => c.status === 'stopped').length})
            </Text>
          </TouchableOpacity>
          {assignableAgents.map((ag) => (
            <TouchableOpacity
              key={ag.id}
              style={[styles.filterChip, selectedAgentFilter === ag.id && styles.filterChipActive]}
              onPress={() => setSelectedAgentFilter(selectedAgentFilter === ag.id ? 'all' : ag.id)}
            >
              <Text style={[styles.filterChipText, selectedAgentFilter === ag.id && styles.filterChipTextActive]}>
                {ag.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#2563EB" />
        </View>
      ) : (
        <FlatList
          data={filteredCustomers}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => {
            const ag = agentMap.get(item.agentId);
            const isStopped = item.status === 'stopped';

            return (
              <View style={[styles.card, isStopped && styles.cardStopped]}>
                <TouchableOpacity
                  accessibilityRole="button"
                  style={styles.cardHeader}
                  activeOpacity={0.8}
                  onPress={() => router.push({ pathname: '/(owner)/customers/[customerId]', params: { customerId: item.id } })}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.customerName}>{item.name}</Text>
                    <Text style={styles.address}>📍 {item.address} {item.landmark ? `(${item.landmark})` : ''}</Text>
                    <Text style={styles.agentTag}>🛵 Agent: {ag?.name ?? item.agentId}</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 6 }}>
                    <View
                      style={[
                        styles.statusBadge,
                        { backgroundColor: isStopped ? '#FEE2E2' : '#D1FAE5' },
                      ]}
                    >
                      <Text style={{ fontSize: 11, fontWeight: '700', color: isStopped ? '#991B1B' : '#065F46' }}>
                        {isStopped ? 'STOPPED' : 'ACTIVE'}
                      </Text>
                    </View>
                    {item.openingBalancePaise > 0 ? (
                      <Text style={styles.obBadge}>
                        Bal: {formatINR(item.openingBalancePaise)}
                      </Text>
                    ) : null}
                  </View>
                </TouchableOpacity>

                <View style={styles.cardFooter}>
                  <Text style={styles.phoneText}>📞 {item.phone}</Text>
                  <CustomerMapButton customer={item} />
                  <TouchableOpacity
                    style={[styles.stopBtn, isStopped && styles.resumeBtn]}
                    onPress={() => handleToggleStop(item)}
                  >
                    <Text style={[styles.stopBtnText, isStopped && { color: '#047857' }]}>
                      {isStopped ? t('restart_customer') : t('stop_customer')}
                    </Text>
                  </TouchableOpacity>
                </View>

                {bottleBalances && (
                  <View style={styles.bottleRow}>
                    <View style={styles.bottleCounts}><BottleCounts balance={bottleBalances[item.id]} /></View>
                    <IconButton name="edit" label={`${t('edit_pending_bottles')} · ${item.name}`} onPress={() => setBottleCustomer(item)} />
                  </View>
                )}
              </View>
            );
          }}
          ListEmptyComponent={
            <Text style={styles.emptyText}>{t('no_matching_customers')}</Text>
          }
        />
      )}

      {bottleCustomer && <EditBottleBalanceSheet customer={bottleCustomer} balance={bottleBalances?.[bottleCustomer.id]} onClose={() => setBottleCustomer(undefined)} />}

      {/* Add Customer Modal */}
      <Modal visible={addModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <ScrollView contentContainerStyle={styles.modalSheet}>
            <Text style={styles.modalTitle}>{t('add_customer')}</Text>

            <Text style={styles.label}>{t('customer_name')}</Text>
            <TextInput style={styles.input} placeholder="e.g. Ramesh Chandra" value={name} onChangeText={setName} />

            <Text style={styles.label}>{t('customer_phone')}</Text>
            <TextInput style={styles.input} placeholder="10-digit mobile number" keyboardType="phone-pad" value={phone} onChangeText={setPhone} />

            <Text style={styles.label}>{t('customer_address')}</Text>
            <TextInput style={styles.input} placeholder="Street / House No." value={address} onChangeText={setAddress} />

            <Text style={styles.label}>{t('customer_landmark')}</Text>
            <TextInput style={styles.input} placeholder="Nearby landmark (optional)" value={landmark} onChangeText={setLandmark} />

            <Text style={styles.label}>{t('customer_agent')}</Text>
            <View style={styles.agentSelector}>
              {assignableAgents.map((a) => (
                <TouchableOpacity
                  key={a.id}
                  style={[styles.agentOption, assignedAgentId === a.id && styles.agentOptionActive]}
                  onPress={() => setAssignedAgentId(a.id)}
                >
                  <Text style={[styles.agentOptionText, assignedAgentId === a.id && styles.agentOptionTextActive]}>
                    {a.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>{t('opening_balance')}</Text>
            <TextInput style={styles.input} placeholder="e.g. 500 (positive if customer owes)" keyboardType="numeric" value={openingBalanceRupees} onChangeText={setOpeningBalanceRupees} />

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 20 }}>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: '#E2E8F0' }]} onPress={() => setAddModalVisible(false)}>
                <Text style={{ fontWeight: '600', color: '#334155' }}>{t('cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: '#2563EB' }]} onPress={handleCreateCustomer} disabled={creating}>
                {creating ? <ActivityIndicator color="#fff" /> : <Text style={{ fontWeight: '700', color: '#fff' }}>{t('save')}</Text>}
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* Bulk Assign Modal */}
      <Modal visible={bulkModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalSheet, { maxHeight: '80%' }]}>
            <Text style={styles.modalTitle}>Bulk Assign Customers to Agent</Text>
            <Text style={styles.label}>Select Target Agent:</Text>
            <View style={styles.agentSelector}>
              {assignableAgents.map((a) => (
                <TouchableOpacity
                  key={a.id}
                  style={[styles.agentOption, bulkTargetAgentId === a.id && styles.agentOptionActive]}
                  onPress={() => setBulkTargetAgentId(a.id)}
                >
                  <Text style={[styles.agentOptionText, bulkTargetAgentId === a.id && styles.agentOptionTextActive]}>
                    {a.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={[styles.label, { marginTop: 12 }]}>Select Customers ({selectedCustomerIds.length} selected):</Text>
            <FlatList
              data={customers}
              keyExtractor={(c) => c.id}
              style={{ maxHeight: 200, marginVertical: 8 }}
              renderItem={({ item }) => {
                const selected = selectedCustomerIds.includes(item.id);
                return (
                  <TouchableOpacity
                    style={[styles.bulkItem, selected && styles.bulkItemSelected]}
                    onPress={() => toggleSelectCustomer(item.id)}
                  >
                    <Text style={{ fontSize: 16 }}>{selected ? '☑️' : '⬜'}</Text>
                    <Text style={{ flex: 1, fontSize: 14, fontWeight: '600' }}>{item.name}</Text>
                    <Text style={{ fontSize: 12, color: '#64748B' }}>{agentMap.get(item.agentId)?.name}</Text>
                  </TouchableOpacity>
                );
              }}
            />

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: '#E2E8F0' }]} onPress={() => setBulkModalVisible(false)}>
                <Text style={{ fontWeight: '600', color: '#334155' }}>{t('cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: '#2563EB' }]} onPress={handleConfirmBulkAssign}>
                <Text style={{ fontWeight: '700', color: '#fff' }}>Apply ({selectedCustomerIds.length})</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  bottleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, borderColor: '#E2E8F0', marginTop: 8 },
  bottleCounts: { flex: 1 },
  safe: { flex: 1, backgroundColor: '#F8FAFC' },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, paddingTop: 12, paddingBottom: 10,
    backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#E2E8F0',
  },
  title: { fontSize: 22, fontWeight: '800', color: '#0F172A' },
  subtitle: { fontSize: 12, color: '#64748B', marginTop: 2 },
  addBtn: { backgroundColor: '#2563EB', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  addBtnText: { color: '#fff', fontWeight: '600', fontSize: 13 },
  bulkBtn: { backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  bulkBtnText: { color: '#1E40AF', fontWeight: '600', fontSize: 13 },
  searchBox: { paddingHorizontal: 16, paddingTop: 12 },
  filtersRow: { paddingHorizontal: 16, paddingVertical: 10 },
  filterChip: {
    backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1',
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16,
  },
  filterChipActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  filterChipText: { fontSize: 12, fontWeight: '600', color: '#475569' },
  filterChipTextActive: { color: '#FFFFFF' },
  list: { padding: 16, gap: 12 },
  card: {
    backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16,
    borderWidth: 1, borderColor: '#E2E8F0',
  },
  cardStopped: { opacity: 0.65, backgroundColor: '#FFF5F5', borderColor: '#FECACA' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  customerName: { fontSize: 17, fontWeight: '700', color: '#0F172A' },
  address: { fontSize: 13, color: '#64748B', marginTop: 3 },
  agentTag: { fontSize: 12, color: '#2563EB', marginTop: 4, fontWeight: '600' },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12 },
  obBadge: { fontSize: 11, fontWeight: '700', color: '#B45309', backgroundColor: '#FEF3C7', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  cardFooter: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#F1F5F9',
  },
  phoneText: { flex: 1, fontSize: 13, color: '#475569' },
  stopBtn: { paddingVertical: 4, paddingHorizontal: 8 },
  stopBtnText: { fontSize: 12, color: '#DC2626', fontWeight: '600' },
  resumeBtn: { backgroundColor: '#ECFDF5', borderRadius: 6 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyText: { textAlign: 'center', color: '#94A3B8', marginTop: 30, fontSize: 14 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20 },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#0F172A', marginBottom: 14 },
  label: { fontSize: 13, fontWeight: '600', color: '#475569', marginTop: 10, marginBottom: 4 },
  input: {
    borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10,
    padding: 10, fontSize: 14, backgroundColor: '#F8FAFC',
  },
  agentSelector: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  agentOption: {
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8,
    borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#F8FAFC',
  },
  agentOptionActive: { borderColor: '#2563EB', backgroundColor: '#EFF6FF' },
  agentOptionText: { fontSize: 13, color: '#475569' },
  agentOptionTextActive: { color: '#2563EB', fontWeight: '700' },
  modalBtn: { flex: 1, paddingVertical: 14, borderRadius: 10, alignItems: 'center' },
  bulkItem: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingVertical: 8, paddingHorizontal: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9',
  },
  bulkItemSelected: { backgroundColor: '#EFF6FF' },
});
