import {StyleSheet} from 'react-native';
import {colors} from './colors';
import {fonts} from './fonts';

export const typography = StyleSheet.create({
  brand: {
    color: colors.text,
    fontFamily: fonts.bold,
    fontSize: 48,
    fontWeight: '700',
    letterSpacing: -1.8,
    lineHeight: 50,
  },
  brandMark: {
    color: colors.primary,
    fontFamily: fonts.semibold,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 4.5,
    textTransform: 'uppercase',
  },
  title: {
    color: colors.text,
    fontFamily: fonts.bold,
    fontSize: 30,
    fontWeight: '700',
    letterSpacing: -0.8,
  },
  subtitle: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 23,
    letterSpacing: 0.1,
  },
  label: {
    color: colors.textDim,
    fontFamily: fonts.semibold,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.6,
    textTransform: 'uppercase',
  },
  body: {
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: 16,
    lineHeight: 22,
  },
  mono: {
    color: colors.teal,
    fontFamily: fonts.monoMedium,
    fontSize: 13,
    fontWeight: '500',
    letterSpacing: 0.2,
  },
});
