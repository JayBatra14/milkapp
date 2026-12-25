import { StyleSheet, Text, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import { useTranslation } from '../i18n';
import { ActionIcon } from './ActionIcon';

const lineHeight = 20;

export function AddressLine({ address, landmark, style }: {
  address: string;
  landmark?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { text } = useTranslation();
  const { fontScale } = useWindowDimensions();

  return (
    <View style={[styles.row, style]}>
      <View style={[styles.pin, { height: Math.ceil(lineHeight * fontScale) }]}>
        <ActionIcon name="pin" size={16} color="#64748B" />
      </View>
      <Text style={styles.address}>{text(address)}{landmark ? ` · ${text(landmark)}` : ''}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 5 },
  pin: { justifyContent: 'center' },
  address: { flex: 1, fontSize: 14, lineHeight, includeFontPadding: false, color: '#475569' },
});
