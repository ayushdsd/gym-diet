/**
 * CustomModal: the app's confirm / alert dialog (replaces Alert.alert).
 * Centered sheet on a measured scrim; destructive actions are coloured red.
 */
import React, { useEffect } from 'react';
import { View, Text, Modal, StyleSheet, Pressable } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, Easing } from 'react-native-reanimated';
import { colors, spacing, borderRadius, type } from '../constants/theme';
import { Button } from './ui/Button';

export type CustomModalProps = {
  visible: boolean;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  onConfirm: () => void;
  onCancel: () => void;
  type?: 'default' | 'destructive';
};

export const CustomModal: React.FC<CustomModalProps> = ({
  visible,
  title,
  message,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  onConfirm,
  onCancel,
  type: kind = 'default',
}) => {
  const p = useSharedValue(0);

  useEffect(() => {
    p.value = withTiming(visible ? 1 : 0, {
      duration: visible ? 240 : 150,
      easing: visible ? Easing.out(Easing.exp) : Easing.in(Easing.quad),
    });
  }, [visible]);

  const overlayStyle = useAnimatedStyle(() => ({ opacity: p.value }));
  const modalStyle = useAnimatedStyle(() => ({
    opacity: p.value,
    transform: [{ translateY: (1 - p.value) * 16 }, { scale: 0.96 + p.value * 0.04 }],
  }));

  // An alert with no cancel action shows a single button
  const showCancel = !!cancelText;

  return (
    <Modal visible={visible} transparent animationType="none" statusBarTranslucent onRequestClose={onCancel}>
      <View style={styles.container}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} accessibilityLabel="Close dialog" accessibilityRole="button">
          <Animated.View style={[styles.overlay, overlayStyle]} />
        </Pressable>

        <Animated.View style={[styles.modal, modalStyle]} accessibilityViewIsModal accessibilityRole="alert">
          <Text style={styles.title} accessibilityRole="header">
            {title}
          </Text>
          <Text style={styles.message}>{message}</Text>

          <View style={styles.buttonRow}>
            {showCancel ? (
              <Button title={cancelText} variant="secondary" size="md" onPress={onCancel} style={styles.btn} />
            ) : null}
            <Button
              title={confirmText}
              variant={kind === 'destructive' ? 'danger' : 'primary'}
              size="md"
              onPress={onConfirm}
              style={styles.btn}
            />
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.xl },
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.scrim },
  modal: {
    backgroundColor: colors.surfaceRaised,
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    width: '100%',
    maxWidth: 400,
  },
  title: { ...type.title2, color: colors.textPrimary, marginBottom: spacing.sm },
  message: { ...type.body, color: colors.textSecondary, marginBottom: spacing.xl },
  buttonRow: { flexDirection: 'row', gap: spacing.md },
  btn: { flex: 1 },
});
