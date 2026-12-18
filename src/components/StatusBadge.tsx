import {StyleSheet, Text, View} from 'react-native';
import {colors} from '../theme/colors';
import {fonts} from '../theme/fonts';
import {PulseDot} from './PulseDot';

type StatusBadgeProps = {
  label: string;
  tone?: 'neutral' | 'success' | 'warning' | 'danger';
  pulse?: boolean;
};

export function StatusBadge({
  label,
  tone = 'neutral',
  pulse = false,
}: StatusBadgeProps) {
  const toneColor =
    tone === 'success'
      ? colors.success
      : tone === 'warning'
        ? colors.warning
        : tone === 'danger'
          ? colors.danger
          : colors.textMuted;

  return (
    <View
      style={[
        styles.container,
        {
          borderColor: `${toneColor}40`,
          backgroundColor: `${toneColor}14`,
        },
      ]}>
      {pulse ? (
        <PulseDot color={toneColor} size={7} />
      ) : (
        <View style={[styles.dot, {backgroundColor: toneColor}]} />
      )}
      <Text style={[styles.label, {color: toneColor}]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  label: {
    fontFamily: fonts.semibold,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
});
