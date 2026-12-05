import { router } from 'expo-router';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActionIcon, IconButton } from '../../../../src/components/ActionIcon';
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
                <View style={styles.address}>
                  <ActionIcon name="pin" size={16} color="#64748B" />
                  <Text style={[styles.secondary, styles.addressText]}>{customer.address}{customer.landmark ? ` · ${customer.landmark}` : ''}</Text>
                </View>
              </Pressable>
              <IconButton
                name="phone"
                label={`${t('call_customer')} ${customer.name}`}
                disabled={!customer.phone}
                onPress={() => openDialer(customer.phone)}
              />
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
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#fff' },
  customer: { flex: 1, alignSelf: 'stretch', justifyContent: 'center', gap: 6 },
  name: { color: '#0F172A', fontSize: 16, fontWeight: '700' },
  address: { flexDirection: 'row', alignItems: 'flex-start', gap: 5 },
  addressText: { flex: 1, lineHeight: 19 },
  secondary: { color: '#475569', fontSize: 14 },
  message: { margin: 20, alignItems: 'center', textAlign: 'center' },
});
