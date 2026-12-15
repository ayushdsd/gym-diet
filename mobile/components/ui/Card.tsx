import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { ScaleTouchable } from '../ScaleTouchable';
import { colors, spacing, card } from '../../constants/theme';

interface CardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  tone?: 'default' | 'raised' | 'accent' | 'ink';
  padded?: boolean;
  testID?: string;
}

export function Card({ children, style, onPress, accessibilityLabel, accessibilityHint, tone = 'default', padded = true, testID }: CardProps) {
  const toneStyle = tone === 'raised' ? styles.raised : tone === 'accent' ? styles.accent : tone === 'ink' ? styles.ink : null;
  if (onPress) {
    return (
      <ScaleTouchable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        onPress={onPress}
        scaleTo={0.98}
        style={[styles.card, padded && styles.padded, toneStyle, style]}
      >
        {children}
      </ScaleTouchable>
    );
  }
  return <View testID={testID} style={[styles.card, padded && styles.padded, toneStyle, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  card: { ...card },
  padded: { padding: spacing.lg + 2 },
  raised: { backgroundColor: colors.surfaceRaised },
  accent: { backgroundColor: colors.primarySoft },
  ink: { backgroundColor: colors.hero },
});
