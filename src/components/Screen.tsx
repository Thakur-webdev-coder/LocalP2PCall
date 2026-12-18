import type {ReactNode} from 'react';
import {
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {useHeaderHeight} from '@react-navigation/elements';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {typography} from '../theme/typography';
import {Atmosphere} from './Atmosphere';

type ScreenProps = {
  title: string;
  subtitle?: string;
  children: ReactNode;
  scroll?: boolean;
  footer?: ReactNode;
  eyebrow?: string;
};

export function Screen({
  title,
  subtitle,
  children,
  scroll = true,
  footer,
  eyebrow,
}: ScreenProps) {
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();

  const content = (
    <View style={styles.content}>
      {eyebrow ? <Text style={typography.brandMark}>{eyebrow}</Text> : null}
      <Text style={typography.title}>{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      {children}
    </View>
  );

  return (
    <View
      style={[
        styles.root,
        {
          paddingTop: 12,
          paddingBottom: Math.max(insets.bottom, 14),
        },
      ]}>
      <Atmosphere />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior="padding"
        keyboardVerticalOffset={headerHeight}>
        {scroll ? (
          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            nestedScrollEnabled
            showsVerticalScrollIndicator={false}>
            {content}
          </ScrollView>
        ) : (
          <View style={styles.flex}>{content}</View>
        )}
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    paddingHorizontal: 22,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 28,
  },
  content: {
    gap: 16,
  },
  subtitle: {
    ...typography.subtitle,
    marginTop: -4,
  },
  footer: {
    paddingTop: 12,
    gap: 10,
  },
});
