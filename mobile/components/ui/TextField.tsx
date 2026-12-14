import React, { forwardRef, useState } from 'react';
import { Platform, Pressable, StyleProp, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle } from 'react-native';
import { colors, borderRadius, spacing, type, fonts } from '../../constants/theme';
import { EyeIcon, EyeOffIcon } from '../icons/icons';

interface TextFieldProps extends TextInputProps {
  label: string;
  icon?: React.ReactNode;
  error?: string | null;
  hint?: string;
  containerStyle?: StyleProp<ViewStyle>;
  /** Show a show/hide toggle for passwords */
  secureToggle?: boolean;
  suffix?: string;
}

/** Labelled input: visible label, 56dp field, error under the field. */
export const TextField = forwardRef<TextInput, TextFieldProps>(function TextField(
  { label, icon, error, hint, containerStyle, secureToggle, secureTextEntry, suffix, style, onFocus, onBlur, ...rest },
  ref,
) {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);
  const isSecure = secureToggle ? hidden : secureTextEntry;
  return (
    <View style={[styles.container, containerStyle]}>
      <Text style={styles.label} nativeID={`${label}-label`}>
        {label}
      </Text>
      <View style={[styles.field, focused && styles.fieldFocused, !!error && styles.fieldError]}>
        {icon ? <View style={styles.icon}>{icon}</View> : null}
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          accessibilityLabelledBy={`${label}-label`}
          placeholderTextColor={colors.textTertiary}
          selectionColor={colors.primary}
          cursorColor={colors.primary}
          secureTextEntry={isSecure}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[styles.input, style]}
          {...rest}
        />
        {suffix ? <Text style={styles.suffix}>{suffix}</Text> : null}
        {secureToggle ? (
          <Pressable
            onPress={() => setHidden((h) => !h)}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
            hitSlop={12}
            style={styles.toggle}
          >
            {hidden ? <EyeIcon size={20} color={colors.textSecondary} /> : <EyeOffIcon size={20} color={colors.textSecondary} />}
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  label: { ...type.overline, color: colors.textPrimary, textTransform: 'uppercase' },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    paddingHorizontal: spacing.lg,
  },
  fieldFocused: { borderColor: colors.primary, borderBottomWidth: 4 },
  fieldError: { borderColor: colors.error },
  icon: { marginRight: spacing.md },
  input: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 16,
    color: colors.textPrimary,
    paddingVertical: 14,
    // @ts-ignore web only
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
  },
  suffix: { ...type.callout, color: colors.textTertiary, marginLeft: spacing.sm },
  toggle: { padding: 4, marginLeft: spacing.sm },
  error: { ...type.footnote, color: colors.error },
  hint: { ...type.footnote, color: colors.textTertiary },
});
