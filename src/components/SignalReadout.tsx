import {StyleSheet, Text, View} from 'react-native';
import {colors} from '../theme/colors';
import {fonts} from '../theme/fonts';
import {PulseDot} from './PulseDot';

type SignalReadoutProps = {
  host?: string | null;
  port?: number | null;
  live?: boolean;
  hint?: string;
};

export function SignalReadout({
  host,
  port,
  live = false,
  hint = 'Share IP:port if NSD discovery fails on the client.',
}: SignalReadoutProps) {
  const listening = host != null && port != null;

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.label}>Endpoint</Text>
        {live ? (
          <View style={styles.liveRow}>
            <PulseDot size={6} />
            <Text style={styles.liveLabel}>LIVE</Text>
          </View>
        ) : null}
      </View>
      {listening ? (
        <>
          <Text style={styles.host} selectable>
            {host}
          </Text>
          <Text style={styles.port} selectable>
            :{port}
          </Text>
        </>
      ) : (
        <Text style={styles.idle}>Not listening yet</Text>
      )}
      <Text style={styles.hint}>{hint}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.borderSoft,
    borderWidth: 1,
    borderRadius: 22,
    padding: 18,
    gap: 6,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  label: {
    color: colors.textDim,
    fontFamily: fonts.semibold,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  liveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  liveLabel: {
    color: colors.primary,
    fontFamily: fonts.semibold,
    fontSize: 10,
    letterSpacing: 1.4,
  },
  host: {
    color: colors.primary,
    fontFamily: fonts.monoMedium,
    fontSize: 22,
    letterSpacing: -0.3,
  },
  port: {
    color: colors.teal,
    fontFamily: fonts.monoMedium,
    fontSize: 28,
    fontWeight: '500',
    letterSpacing: -0.6,
    marginTop: -2,
  },
  idle: {
    color: colors.textMuted,
    fontFamily: fonts.semibold,
    fontSize: 20,
    letterSpacing: -0.4,
    paddingVertical: 8,
  },
  hint: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 6,
  },
});
