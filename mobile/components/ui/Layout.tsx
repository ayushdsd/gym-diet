import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing, type, gutter, fonts } from '../../constants/theme';
import { ArrowLeftIcon } from '../icons/icons';
import { IconButton } from './IconButton';

/** Top bar for pushed screens: back, title, optional right slot. */
export function ScreenHeader({
  title,
  onBack,
  right,
  subtitle,
  style,
}: {
  title?: string;
  subtitle?: string;
  onBack?: () => void;
  right?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const router = useRouter();
  return (
    <View style={[styles.header, style]}>
      <IconButton
        accessibilityLabel="Go back"
        onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/(tabs)')))}
      >
        <ArrowLeftIcon size={22} color={colors.textPrimary} />
      </IconButton>
      <View style={styles.headerText}>
        {title ? (
          <Text style={styles.headerTitle} numberOfLines={1} accessibilityRole="header">
            {title}
          </Text>
        ) : null}
        {subtitle ? <Text style={styles.headerSub} numberOfLines={1}>{subtitle}</Text> : null}
      </View>
      <View style={styles.right}>{right}</View>
    </View>
  );
}

/** Section title with an optional text action. */
export function SectionHeader({ title, actionLabel, onAction, style }: { title: string; actionLabel?: string; onAction?: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.section, style]}>
      <Text style={styles.sectionTitle} accessibilityRole="header">
        {title}
      </Text>
      {actionLabel && onAction ? (
        <Pressable onPress={onAction} accessibilityRole="button" hitSlop={12} style={styles.sectionAction}>
          <Text style={styles.sectionActionText}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Thin progress bar. value 0..1 */
export function ProgressBar({ value, color = colors.primary, height = 8, style, accessibilityLabel }: { value: number; color?: string; height?: number; style?: StyleProp<ViewStyle>; accessibilityLabel?: string }) {
  const pct = Math.max(0, Math.min(1, isFinite(value) ? value : 0));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }}
      style={[{ height, borderRadius: height, backgroundColor: colors.track, overflow: 'hidden' }, style]}
    >
      <View style={{ width: `${pct * 100}%`, height: '100%', borderRadius: height, backgroundColor: color }} />
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: gutter - 4,
    paddingVertical: spacing.sm,
    gap: spacing.md,
    minHeight: 60,
  },
  headerText: { flex: 1 },
  headerTitle: { ...type.title2, color: colors.textPrimary },
  headerSub: { ...type.footnote, color: colors.textTertiary },
  right: { minWidth: 44, alignItems: 'flex-end' },
  section: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  sectionTitle: { ...type.overline, color: colors.textPrimary, textTransform: 'uppercase' },
  sectionAction: { minHeight: 32, justifyContent: 'center' },
  sectionActionText: { ...type.footnote, color: colors.primaryText },
});

/** Bottom action bar that sits above the home indicator / nav bar. */
export function StickyFooter({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[footerStyles.bar, { paddingBottom: Math.max(insets.bottom, spacing.lg) }, style]}>{children}</View>
  );
}

/** App mark: an orange plate with three rising ink bars, plus the wordmark. */
export function BrandMark({ size = 36, showName = true }: { size?: number; showName?: boolean }) {
  return (
    <View style={footerStyles.brand} accessible accessibilityLabel="AI Diet Tracker">
      <View style={[footerStyles.mark, { width: size, height: size, borderRadius: size * 0.3 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: size * 0.07, height: size * 0.5 }}>
          <View style={{ width: size * 0.12, height: '45%', backgroundColor: colors.onPrimary, borderRadius: 2 }} />
          <View style={{ width: size * 0.12, height: '70%', backgroundColor: colors.onPrimary, borderRadius: 2 }} />
          <View style={{ width: size * 0.12, height: '100%', backgroundColor: colors.onPrimary, borderRadius: 2 }} />
        </View>
      </View>
      {showName ? <Text style={footerStyles.brandName}>AI DIET TRACKER</Text> : null}
    </View>
  );
}

const footerStyles = StyleSheet.create({
  bar: {
    paddingHorizontal: gutter,
    paddingTop: spacing.md,
    backgroundColor: colors.background,
    borderTopWidth: 2,
    borderTopColor: colors.line,
    gap: spacing.sm,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  mark: { backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  brandName: { fontFamily: fonts.display, fontSize: 20, lineHeight: 26, letterSpacing: 0.6, color: colors.textPrimary },
});
