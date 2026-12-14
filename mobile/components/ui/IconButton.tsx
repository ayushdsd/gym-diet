import React from 'react';
import { StyleProp, StyleSheet, ViewStyle } from 'react-native';
import { ScaleTouchable } from '../ScaleTouchable';
import { colors, borderRadius } from '../../constants/theme';
import { haptics } from '../../utils/haptics';

interface IconButtonProps {
  onPress?: () => void;
  accessibilityLabel: string;
  children: React.ReactNode;
  variant?: 'surface' | 'plain' | 'primary';
  size?: number;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Icon-only control: always 48x48 touch area and a spoken label. */
export function IconButton({
  onPress,
  accessibilityLabel,
  children,
  variant = 'surface',
  size = 44,
  disabled,
  style,
  testID,
}: IconButtonProps) {
  const bg =
    variant === 'primary' ? colors.primary : variant === 'surface' ? colors.surfaceRaised : 'transparent';
  const pad = Math.max(0, (48 - size) / 2);
  return (
    <ScaleTouchable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      hitSlop={{ top: pad, bottom: pad, left: pad, right: pad }}
      onPress={() => {
        haptics.light();
        onPress?.();
      }}
      style={[
        styles.base,
        {
          width: size,
          height: size,
          borderRadius: borderRadius.full,
          backgroundColor: bg,
          borderWidth: variant === 'surface' ? 1 : 0,
        },
        style,
      ]}
    >
      {children}
    </ScaleTouchable>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center', borderColor: colors.border },
});
