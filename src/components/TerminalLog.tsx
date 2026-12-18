import {useEffect, useRef} from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ScrollViewInstance,
} from 'react-native';
import {colors} from '../theme/colors';
import {fonts} from '../theme/fonts';

type LogLine = {id: string; text: string};

type TerminalLogProps = {
  lines: LogLine[];
  emptyLabel?: string;
  maxHeight?: number;
};

export function TerminalLog({
  lines,
  emptyLabel = 'No events yet.',
  maxHeight = 160,
}: TerminalLogProps) {
  const scrollRef = useRef<ScrollViewInstance | null>(null);

  useEffect(() => {
    if (lines.length === 0) {
      return;
    }
    requestAnimationFrame(() => {
      scrollRef.current?.scrollToEnd({animated: true});
    });
  }, [lines]);

  return (
    <View style={styles.shell}>
      <View style={styles.chrome}>
        <View style={[styles.dot, {backgroundColor: colors.danger}]} />
        <View style={[styles.dot, {backgroundColor: colors.warning}]} />
        <View style={[styles.dot, {backgroundColor: colors.success}]} />
        <Text style={styles.chromeLabel}>signal log</Text>
      </View>
      <ScrollView
        ref={ref => {
          scrollRef.current = ref;
        }}
        style={[styles.logBox, {height: maxHeight}]}
        contentContainerStyle={styles.logContent}
        nestedScrollEnabled
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator>
        {lines.length === 0 ? (
          <Text style={styles.empty}>{emptyLabel}</Text>
        ) : (
          lines.map(line => (
            <Text key={line.id} style={styles.logLine}>
              <Text style={styles.prompt}>› </Text>
              {line.text}
            </Text>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    overflow: 'hidden',
    backgroundColor: '#070D0A',
  },
  chrome: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderSoft,
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  chromeLabel: {
    marginLeft: 8,
    color: colors.textDim,
    fontFamily: fonts.mono,
    fontSize: 10,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  logBox: {
    flexGrow: 0,
  },
  logContent: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexGrow: 1,
  },
  empty: {
    color: colors.textDim,
    fontFamily: fonts.mono,
    fontSize: 11,
  },
  logLine: {
    color: colors.teal,
    fontFamily: fonts.mono,
    fontSize: 11,
    marginBottom: 6,
    lineHeight: 16,
  },
  prompt: {
    color: colors.primary,
  },
});
