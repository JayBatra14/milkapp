import { Image, Pressable, StyleSheet, View } from 'react-native';

const icons = {
  add: require('../../assets/actions/add.png'),
  vacation: require('../../assets/actions/vacation.png'),
  phone: require('../../assets/actions/phone.png'),
  pin: require('../../assets/actions/pin.png'),
  profile: require('../../assets/actions/profile.png'),
};

type IconName = keyof typeof icons;

export function ActionIcon({ name, size = 18, color = '#1D4ED8' }: {
  name: IconName;
  size?: number;
  color?: string;
}) {
  return <Image accessible={false} source={icons[name]} style={{ width: size, height: size, tintColor: color }} />;
}

export function IconButton({ name, label, onPress, disabled = false, prominent = false }: {
  name: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  prominent?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={styles.target}>
      {({ pressed }) => (
        <View style={[styles.circle, prominent && styles.prominent, pressed && styles.pressed, disabled && styles.disabled]}>
          <ActionIcon name={name} color={prominent ? '#FFFFFF' : '#1D4ED8'} />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  target: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  circle: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#EFF6FF', alignItems: 'center', justifyContent: 'center' },
  prominent: { backgroundColor: '#1D4ED8' },
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.4 },
});
