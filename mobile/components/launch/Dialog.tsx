import React from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../../constants/theme';
import { Btn, LinkBtn } from './Kit';

/** Small centred card for quick edits (weight, note, targets, times). */
export function Dialog({
  visible,
  title,
  onClose,
  children,
  primary,
  onPrimary,
  busy,
  secondary = 'Cancel',
  testID,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  primary?: string;
  onPrimary?: () => void;
  busy?: boolean;
  secondary?: string;
  testID?: string;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.wrap}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]} />
        <View style={s.card} testID={testID} accessibilityViewIsModal>
          <Text accessibilityRole="header" style={s.title}>
            {title}
          </Text>
          <View style={{ gap: 12 }}>{children}</View>
          <View style={{ gap: 4, marginTop: 4 }}>
            {primary ? <Btn title={primary} onPress={onPrimary} loading={busy} /> : null}
            <LinkBtn title={secondary} onPress={onClose} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, justifyContent: 'center', padding: 20 },
  card: {
    backgroundColor: colors.sheet,
    borderRadius: 20,
    borderWidth: 2,
    borderBottomWidth: 6,
    borderColor: colors.line,
    borderBottomColor: colors.shadowEdge,
    padding: 18,
    gap: 14,
  },
  title: { fontFamily: fonts.display, fontSize: 26, lineHeight: 32, textTransform: 'uppercase', color: colors.text },
});

export const fieldStyle = {
  height: 56,
  borderRadius: 16,
  borderWidth: 2,
  borderColor: colors.text,
  backgroundColor: colors.field,
  paddingHorizontal: 14,
  fontFamily: fonts.medium,
  fontSize: 18,
  color: colors.text,
} as const;
