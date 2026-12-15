import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { ScaleTouchable } from '../ScaleTouchable';
import { colors, borderRadius, spacing, type } from '../../constants/theme';
import { CheckIcon } from '../icons/icons';
import { haptics } from '../../utils/haptics';

interface SelectRowProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  selected: boolean;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  /** large = taller card for onboarding choices */
  large?: boolean;
  testID?: string;
}

/** A single choice in a list. Selected = orange tint + filled check. */
export function SelectRow({ title, subtitle, icon, selected, onPress, style, large, testID }: SelectRowProps) {
  return (
    <ScaleTouchable
      testID={testID}
      accessibilityRole="radio"
      accessibilityState={{ selected, checked: selected }}
      accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
      onPress={() => {
        haptics.selection();
        onPress();
      }}
      scaleTo={0.98}
      style={[styles.row, large && styles.large, selected && styles.selected, style]}
    >
      {icon ? <View style={[styles.icon, large && styles.iconLarge, selected && styles.iconSelected]}>{icon}</View> : null}
      <View style={styles.text}>
        <Text style={[styles.title, large && styles.titleLarge]} numberOfLines={2}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      <View style={[styles.radio, selected && styles.radioOn]}>
        {selected ? <CheckIcon size={14} color={colors.onPrimary} strokeWidth={3} /> : null}
      </View>
    </ScaleTouchable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 64,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: colors.line,
    gap: spacing.md,
  },
  large: { minHeight: 84, paddingVertical: spacing.lg, borderRadius: borderRadius.lg },
  selected: { borderColor: colors.text, backgroundColor: colors.primarySoft },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconLarge: { width: 48, height: 48, borderRadius: 14 },
  iconSelected: { backgroundColor: colors.primary },
  text: { flex: 1 },
  title: { ...type.headline, color: colors.textPrimary },
  titleLarge: { ...type.title3 },
  subtitle: { ...type.subhead, color: colors.textSecondary, marginTop: 2 },
  radio: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { backgroundColor: colors.primary, borderColor: colors.primary },
});
