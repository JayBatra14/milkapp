import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

const icons = {
  add: require('../../assets/actions/add.png'),
  vacation: require('../../assets/actions/vacation.png'),
  phone: require('../../assets/actions/phone.png'),
  whatsapp: require('../../assets/actions/whatsapp.png'),
  view: require('../../assets/actions/view.png'),
  pin: require('../../assets/actions/pin.png'),
  profile: require('../../assets/actions/profile.png'),
  edit: require('../../assets/actions/edit.png'),
  calendar: require('../../assets/tabs/calendar.png'),
  rate: require('../../assets/actions/rate.png'),
  deactivate: require('../../assets/actions/deactivate.png'),
  delete: require('../../assets/actions/delete.png'),
  supplier: require('../../assets/actions/supplier.png'),
};

type IconName = keyof typeof icons;

const toneColors = {
  default: { foreground: '#1D4ED8', background: '#EFF6FF' },
  whatsapp: { foreground: '#067451', background: '#E6F7EE' },
  warning: { foreground: '#92400E', background: '#FEF3C7' },
  danger: { foreground: '#B91C1C', background: '#FEE2E2' },
};

export function ActionIcon({ name, size = 18, color = '#1D4ED8' }: {
  name: IconName;
  size?: number;
  color?: string;
}) {
  return <Image accessible={false} source={icons[name]} style={{ width: size, height: size, tintColor: color }} />;
}

export function IconButton({ name, label, caption, onPress, disabled = false, prominent = false, tone = 'default' }: {
  name: IconName;
  label: string;
  caption?: string;
  onPress: () => void;
  disabled?: boolean;
  prominent?: boolean;
  tone?: keyof typeof toneColors;
}) {
  const { foreground, background } = toneColors[tone];
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={caption ? styles.captioned : styles.target}>
      {({ pressed }) => (
        <>
          <View style={[styles.circle, { backgroundColor: prominent ? foreground : background }, pressed && styles.pressed, disabled && styles.disabled]}>
            <ActionIcon name={name} color={prominent ? '#FFFFFF' : foreground} />
          </View>
          {!!caption && <Text style={[styles.caption, { color: foreground }]}>{caption}</Text>}
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  target: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  captioned: { minWidth: 58, minHeight: 56, paddingHorizontal: 3, gap: 2, alignItems: 'center', justifyContent: 'center' },
  caption: { fontSize: 11, fontWeight: '600', textAlign: 'center' },
  circle: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.4 },
});
