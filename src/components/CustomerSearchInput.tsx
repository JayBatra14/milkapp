import { StyleSheet, TextInput, type StyleProp, type TextStyle } from 'react-native';
import { useTranslation } from '../i18n';

export function CustomerSearchInput({ value, onChangeText, includeAddress = false, style }: {
  value: string;
  onChangeText: (value: string) => void;
  includeAddress?: boolean;
  style?: StyleProp<TextStyle>;
}) {
  const { t } = useTranslation();
  const label = t(includeAddress ? 'search_customers_with_address' : 'search_customers');

  return (
    <TextInput
      accessibilityLabel={label}
      style={[styles.input, style]}
      placeholder={label}
      placeholderTextColor="#64748B"
      autoCorrect={false}
      autoCapitalize="none"
      clearButtonMode="while-editing"
      returnKeyType="search"
      value={value}
      onChangeText={onChangeText}
    />
  );
}

const styles = StyleSheet.create({
  input: { minHeight: 44, paddingHorizontal: 10, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 9, color: '#0F172A', backgroundColor: '#F8FAFC' },
});
