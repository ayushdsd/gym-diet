import React from 'react';
import { ActivityIndicator, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { ScaleTouchable } from '../ScaleTouchable';
import { colors, borderRadius, type, spacing } from '../../constants/theme';
import { haptics } from '../../utils/haptics';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

interface ButtonProps {
  title: string;
  onPress?: () => void;
  variant?: Variant;
  size?: 'md' | 'lg';
  loading?: boolean;
  loadingTitle?: string;
  disabled?: boolean;
  icon?: React.ReactNode;
  iconRight?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
  testID?: string;
}

const variants: Record<Variant, { bg: string; fg: string; border: string }> = {
  primary: { bg: colors.primary, fg: colors.onPrimary, border: colors.ink },
  secondary: { bg: colors.surface, fg: colors.textPrimary, border: colors.ink },
  ghost: { bg: 'transparent', fg: colors.textPrimary, border: 'transparent' },
  danger: { bg: colors.errorSoft, fg: colors.error, border: colors.error },
};

/** The one button. Primary = sunset orange with a hard ink edge, one per screen. */
export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'lg',
  loading = false,
  loadingTitle,
  disabled = false,
  icon,
  iconRight,
  style,
  accessibilityHint,
  testID,
}: ButtonProps) {
  const inactive = disabled || loading;
  // Disabled reads as "not yet": muted surface + tertiary text (opacity would be overridden by the press animation)
  const v =
    disabled && !loading
      ? { bg: variant === 'ghost' ? 'transparent' : colors.surfaceHigh, fg: colors.textTertiary, border: variant === 'ghost' ? 'transparent' : colors.border }
      : variants[variant];
  return (
    <ScaleTouchable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={loading && loadingTitle ? loadingTitle : title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={() => {
        haptics.light();
        onPress?.();
      }}
      style={[
        styles.base,
        size === 'lg' ? styles.lg : styles.md,
        { backgroundColor: v.bg, borderColor: v.border },
        variant === 'ghost' && styles.flat,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={v.fg} size="small" />
      ) : icon ? (
        <View style={styles.icon}>{icon}</View>
      ) : null}
      <Text style={[styles.label, { color: v.fg }]} numberOfLines={1}>
        {loading && loadingTitle ? loadingTitle : title}
      </Text>
      {iconRight && !loading ? <View style={styles.iconRight}>{iconRight}</View> : null}
    </ScaleTouchable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.md,
    borderWidth: 2,
    borderBottomWidth: 4,
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
  },
  flat: { borderWidth: 0, borderBottomWidth: 0 },
  lg: { minHeight: 56 },
  md: { minHeight: 48, paddingHorizontal: spacing.lg },
  label: { ...type.button },
  icon: { marginRight: 2 },
  iconRight: { marginLeft: 2 },
});
