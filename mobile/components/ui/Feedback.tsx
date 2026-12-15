import React, { useEffect } from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle, DimensionValue } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming, withSequence } from 'react-native-reanimated';
import { colors, borderRadius, spacing, type } from '../../constants/theme';
import { AlertCircleIcon, WifiOffIcon } from '../icons/icons';
import { Button } from './Button';

/** Pulsing placeholder block for loading states. */
export function Skeleton({ width = '100%', height = 16, radius = borderRadius.sm, style }: { width?: DimensionValue; height?: number; radius?: number; style?: StyleProp<ViewStyle> }) {
  const o = useSharedValue(0.45);
  useEffect(() => {
    o.value = withRepeat(withSequence(withTiming(0.9, { duration: 700 }), withTiming(0.45, { duration: 700 })), -1);
  }, []);
  const a = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View style={[{ width, height, borderRadius: radius, backgroundColor: colors.surfaceHigh }, a, style]} />;
}

interface StateProps {
  icon?: React.ReactNode;
  title: string;
  message?: string;
  actionTitle?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
  compact?: boolean;
}

/** Empty state: what's missing and the next step. */
export function EmptyState({ icon, title, message, actionTitle, onAction, style, compact }: StateProps) {
  return (
    <View style={[styles.state, compact && styles.compact, style]}>
      {icon ? <View style={styles.iconWrap}>{icon}</View> : null}
      <Text style={styles.title}>{title}</Text>
      {message ? <Text style={styles.message}>{message}</Text> : null}
      {actionTitle && onAction ? (
        <Button title={actionTitle} onPress={onAction} size="md" variant="secondary" style={styles.action} />
      ) : null}
    </View>
  );
}

/** Error state: names the problem and offers a retry. */
export function ErrorState({ title = "Couldn't load this", message, onAction, actionTitle = 'Try again', style, compact, offline }: Partial<StateProps> & { offline?: boolean }) {
  return (
    <View style={[styles.state, compact && styles.compact, style]} accessibilityLiveRegion="polite">
      <View style={[styles.iconWrap, { backgroundColor: colors.errorSoft }]}>
        {offline ? <WifiOffIcon size={24} color={colors.error} /> : <AlertCircleIcon size={24} color={colors.error} />}
      </View>
      <Text style={styles.title}>{title}</Text>
      {message ? <Text style={styles.message}>{message}</Text> : null}
      {onAction ? <Button title={actionTitle} onPress={onAction} size="md" variant="secondary" style={styles.action} /> : null}
    </View>
  );
}

/** Inline banner for form or request errors. */
export function InlineBanner({ message, tone = 'error', style }: { message: string; tone?: 'error' | 'info' | 'success'; style?: StyleProp<ViewStyle> }) {
  const c = tone === 'error' ? colors.error : tone === 'success' ? colors.success : colors.primaryText;
  const bg = tone === 'error' ? colors.errorSoft : tone === 'success' ? colors.successSoft : colors.primarySoft;
  return (
    <View style={[styles.banner, { backgroundColor: bg, borderColor: c }, style]} accessibilityLiveRegion="polite" accessibilityRole="alert">
      <AlertCircleIcon size={18} color={c} />
      <Text style={[styles.bannerText, { color: tone === 'error' ? colors.textPrimary : colors.textPrimary }]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  state: { alignItems: 'center', paddingVertical: spacing.xxl, paddingHorizontal: spacing.xl },
  compact: { paddingVertical: spacing.xl },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: colors.ink,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  title: { ...type.title2, color: colors.textPrimary, textAlign: 'center' },
  message: { ...type.subhead, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.xs, maxWidth: 300 },
  action: { marginTop: spacing.lg, alignSelf: 'center' },
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 2,
  },
  bannerText: { ...type.subhead, flex: 1 },
});
