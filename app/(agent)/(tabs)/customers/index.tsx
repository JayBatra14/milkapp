import { router } from 'expo-router';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useCustomers } from '../../../../src/hooks/useCustomers';
import { useTranslation } from '../../../../src/i18n';
import { openDialer } from '../../../../src/utils/whatsapp';

export default function AgentCustomersScreen() {
  const { t } = useTranslation();
  const customers = useCustomers();
  const sortedCustomers = [...(customers.data ?? [])].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={styles.title}>{t('customers_title')}</Text>
      </View>
      {customers.isLoading ? (
        <ActivityIndicator style={styles.message} color="#2563EB" size="large" />
      ) : customers.isError && !customers.data ? (
        <Pressable accessibilityRole="button" style={styles.message} onPress={() => void customers.refetch()}>
          <Text style={styles.secondary}>{t('error')} · {t('retry')}</Text>
        </Pressable>
      ) : (
        <FlatList
          data={sortedCustomers}
          keyExtractor={(customer) => customer.id}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={customers.isRefetching} onRefresh={() => void customers.refetch()} />}
          ListEmptyComponent={<Text style={[styles.message, styles.secondary]}>{t('empty_state')}</Text>}
          renderItem={({ item: customer }) => (
            <View style={styles.card}>
              <Pressable
                accessibilityRole="button"
                style={styles.customer}
                onPress={() => router.push({ pathname: '/(agent)/customers/[customerId]', params: { customerId: customer.id } })}
              >
                <Text style={styles.name}>{customer.name}</Text>
                <Text style={styles.secondary}>{customer.address}{customer.landmark ? ` · ${customer.landmark}` : ''}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${t('call_customer')} ${customer.name}`}
                disabled={!customer.phone}
                style={[styles.call, !customer.phone && styles.disabled]}
                onPress={() => openDialer(customer.phone)}
              >
                <Text style={styles.callText}>{t('call_customer')}</Text>
              </Pressable>
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { backgroundColor: '#fff', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  title: { color: '#0F172A', fontSize: 24, fontWeight: '800' },
  list: { padding: 16, gap: 10 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#fff' },
  customer: { flex: 1, alignSelf: 'stretch', justifyContent: 'center', gap: 4 },
  name: { color: '#0F172A', fontSize: 16, fontWeight: '700' },
  secondary: { color: '#475569', fontSize: 14 },
  call: { minHeight: 44, minWidth: 60, paddingHorizontal: 12, justifyContent: 'center', alignItems: 'center', backgroundColor: '#EFF6FF', borderRadius: 8 },
  callText: { color: '#1D4ED8', fontWeight: '700' },
  disabled: { opacity: 0.5 },
  message: { margin: 20, alignItems: 'center', textAlign: 'center' },
});
