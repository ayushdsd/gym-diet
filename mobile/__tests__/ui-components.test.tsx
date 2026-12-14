/**
 * Design-system checks for the v1.2.0 redesign: every control has a spoken
 * label and a 48dp touch area, disabled and error states are announced, and
 * text colours keep WCAG AA contrast on every surface.
 */
import React from 'react';
import { Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { Button, ErrorState, IconButton, SelectRow, TextField } from '../components/ui';
import { colors, hitTarget } from '../constants/theme';

const flat = (style: any): any => (Array.isArray(style) ? Object.assign({}, ...style.flat(5).filter(Boolean)) : style || {});

describe('Button', () => {
  it('fires onPress and exposes its title as the label', () => {
    const onPress = jest.fn();
    const { getByRole } = render(<Button title="Log meal" onPress={onPress} />);
    const btn = getByRole('button', { name: 'Log meal' });
    fireEvent.press(btn);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('is at least 48dp tall in both sizes', () => {
    for (const size of ['lg', 'md'] as const) {
      const { getByRole } = render(<Button title="Go" size={size} onPress={() => {}} />);
      const s = flat(getByRole('button').props.style);
      expect(s.height ?? s.minHeight).toBeGreaterThanOrEqual(hitTarget);
    }
  });

  it('announces the disabled state and ignores presses', () => {
    const onPress = jest.fn();
    const { getByRole } = render(<Button title="Next" disabled onPress={onPress} />);
    const btn = getByRole('button', { name: 'Next' });
    expect(btn.props.accessibilityState).toMatchObject({ disabled: true });
    fireEvent.press(btn);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('shows the loading title while busy', () => {
    const { getByRole } = render(<Button title="Log in" loading loadingTitle="Logging in" onPress={() => {}} />);
    expect(getByRole('button', { name: 'Logging in' })).toBeTruthy();
  });
});

describe('IconButton', () => {
  it('needs a label and reaches a 48dp hit area through hitSlop', () => {
    const { getByRole } = render(
      <IconButton accessibilityLabel="Go back" onPress={() => {}}>
        <Text>x</Text>
      </IconButton>,
    );
    const btn = getByRole('button', { name: 'Go back' });
    const size = flat(btn.props.style).width;
    const slop = btn.props.hitSlop;
    expect(size + slop.left + slop.right).toBeGreaterThanOrEqual(hitTarget);
    expect(size + slop.top + slop.bottom).toBeGreaterThanOrEqual(hitTarget);
  });
});

describe('TextField', () => {
  it('has a visible label, a spoken label and shows its error', () => {
    const { getByText, getByLabelText } = render(<TextField label="Email" error="Enter your email." />);
    expect(getByText('Email')).toBeTruthy();
    expect(getByLabelText('Email')).toBeTruthy();
    expect(getByText('Enter your email.')).toBeTruthy();
  });

  it('toggles password visibility', () => {
    const { getByLabelText, getByRole } = render(<TextField label="Password" secureToggle />);
    expect(getByLabelText('Password').props.secureTextEntry).toBe(true);
    fireEvent.press(getByRole('button', { name: 'Show password' }));
    expect(getByLabelText('Password').props.secureTextEntry).toBe(false);
  });
});

describe('SelectRow', () => {
  it('reports its selected state to screen readers', () => {
    const { getByRole } = render(<SelectRow title="Build muscle" selected onPress={() => {}} />);
    const row = getByRole('radio');
    expect(row.props.accessibilityState).toMatchObject({ selected: true });
  });
});

describe('ErrorState', () => {
  it('offers a retry', () => {
    const retry = jest.fn();
    const { getByRole, getByText } = render(<ErrorState title="Can't load today" onAction={retry} />);
    expect(getByText("Can't load today")).toBeTruthy();
    fireEvent.press(getByRole('button', { name: 'Try again' }));
    expect(retry).toHaveBeenCalled();
  });
});

// WCAG relative-luminance contrast
const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

describe('theme contrast', () => {
  const surfaces = [colors.background, colors.surface, colors.surfaceRaised];
  const texts = {
    textPrimary: colors.textPrimary,
    textSecondary: colors.textSecondary,
    textTertiary: colors.textTertiary,
    primaryText: colors.primaryText,
    protein: colors.protein,
    carbs: colors.carbs,
    fats: colors.fats,
    success: colors.success,
    warning: colors.warning,
    error: colors.error,
  };
  for (const [name, fg] of Object.entries(texts)) {
    it(`${name} passes AA (4.5:1) on every surface`, () => {
      for (const bg of surfaces) expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
    });
  }
  it('text on the orange button passes AA', () => {
    expect(contrast(colors.onPrimary, colors.primary)).toBeGreaterThanOrEqual(4.5);
  });
  it('text on ink hero cards passes AA', () => {
    for (const fg of [colors.onInk, colors.onInkMuted, colors.sun, colors.primary, colors.pink]) {
      expect(contrast(fg, colors.ink)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
