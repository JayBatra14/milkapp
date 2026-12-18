import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from '../../../src/i18n';

export default function OwnerReportsScreen() {
  const { t } = useTranslation();
  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('back')} style={styles.back}
          onPress={() => router.canGoBack() ? router.back() : router.replace('/(owner)/dashboard')}>
          <Text style={styles.arrow}>‹</Text>
        </Pressable>
        <Text accessibilityRole="header" style={styles.title}>{t('reports_title')}</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 8, borderBottomWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#fff' },
  back: { width: 44, height: 48, justifyContent: 'center', alignItems: 'center' },
  arrow: { color: '#1D4ED8', fontSize: 26 },
  title: { color: '#0F172A', fontSize: 18, fontWeight: '800' },
});
