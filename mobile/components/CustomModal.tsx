/**
 * CustomModal: the app's confirm / alert dialog (replaces Alert.alert).
 * Centered sheet on a measured scrim; destructive actions are coloured red.
 */
import React, { useEffect } from 'react';
import { View, Text, Modal, StyleSheet, Pressable } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, Easing } from 'react-native-reanimated';
import { colors, spacing, borderRadius, type, fonts } from '../constants/theme';
import { Button } from './ui/Button';
import { LoggedStamp, PlateLoad, SunsetStripe } from './power/Power';
import { useMeals } from '../store/useMeals';

export type CustomModalProps = {
  visible: boolean;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  onConfirm: () => void;
  onCancel: () => void;
  type?: 'default' | 'destructive';
  /** Meal saved: ink hero with the LOGGED stamp and the day's plates loading on the bar */
  celebrate?: { xp?: number };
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
  celebrate,
}) => {
  const calories = useMeals((s) => s.macroTotals.calories);
  const target = useMeals((s) => s.calorieTarget);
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

        <Animated.View style={[styles.modal, celebrate && styles.modalHero, modalStyle]} accessibilityViewIsModal accessibilityRole="alert">
          {celebrate && visible ? (
            <View style={styles.hero}>
              <SunsetStripe height={8} />
              <View style={styles.heroBody}>
                <LoggedStamp xp={celebrate.xp} />
                {target > 0 ? (
                  <>
                    <PlateLoad value={calories / target} size={76} style={{ marginTop: spacing.md }} />
                    <Text style={styles.heroKcal}>
                      {calories.toLocaleString('en-IN')}
                      <Text style={styles.heroKcalOf}> / {target.toLocaleString('en-IN')} KCAL TODAY</Text>
                    </Text>
                  </>
                ) : null}
              </View>
            </View>
          ) : null}
          <View style={celebrate ? styles.inner : undefined}>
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
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg + 4,
    borderWidth: 2,
    borderBottomWidth: 6,
    borderColor: colors.line,
    padding: spacing.xl,
    width: '100%',
    maxWidth: 400,
  },
  modalHero: { padding: 0, overflow: 'hidden' },
  hero: { backgroundColor: colors.hero },
  heroBody: { alignItems: 'center', paddingTop: spacing.xl, paddingBottom: spacing.lg, paddingHorizontal: spacing.lg },
  heroKcal: { fontFamily: fonts.display, fontSize: 24, lineHeight: 32, color: colors.onHero, marginTop: spacing.sm },
  heroKcalOf: { fontFamily: fonts.heavy, fontSize: 12, letterSpacing: 1, color: colors.onHeroMuted },
  inner: { padding: spacing.xl },
  title: { ...type.title2, color: colors.textPrimary, marginBottom: spacing.sm },
  message: { ...type.body, color: colors.textSecondary, marginBottom: spacing.xl },
  buttonRow: { flexDirection: 'row', gap: spacing.md },
  btn: { flex: 1 },
});
