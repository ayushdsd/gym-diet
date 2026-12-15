/**
 * The fun animations (shaker, water glass, fist bump, XP overflow, voice blobs, pull to lift)
 * and the theme switch: they show the right numbers and labels and do the right thing.
 */
import React from 'react';
import { Text } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { ShakerMeter } from '../components/fun/ShakerMeter';
import { WaterTile } from '../components/fun/WaterTile';
import { FistBump } from '../components/fun/FistBump';
import { XPBar } from '../components/fun/XPBar';
import { VoiceBlobs } from '../components/fun/VoiceBlobs';
import { LiftScrollView } from '../components/fun/LiftScrollView';
import { AppearancePicker } from '../components/fun/AppearancePicker';
import { levelEnd, levelOf, levelProgress, levelStart, xpToNext } from '../utils/level';
jest.mock('expo-secure-store', () => {
  const m: Record<string, string> = {};
  return {
    getItem: (k: string) => (k in m ? m[k] : null),
    setItem: (k: string, v: string) => {
      m[k] = v;
    },
    deleteItemAsync: async (k: string) => {
      delete m[k];
    },
    getItemAsync: async (k: string) => (k in m ? m[k] : null),
    setItemAsync: async (k: string, v: string) => {
      m[k] = v;
    },
  };
});
import { getThemePref, saveThemePref, setReturnTo, takeReturnTo } from '../utils/themePref';

describe('level maths (same as the server)', () => {
  it('matches floor(sqrt(xp/100)) with level 1 from 0 XP', () => {
    expect(levelOf(0)).toBe(1);
    expect(levelOf(399)).toBe(1);
    expect(levelOf(400)).toBe(2);
    expect(levelOf(1599)).toBe(3);
    expect(levelOf(1600)).toBe(4);
    expect(levelStart(1)).toBe(0);
    expect(levelStart(4)).toBe(1600);
    expect(levelEnd(3)).toBe(1600);
    expect(xpToNext(1515)).toBe(85);
    expect(levelProgress(1250)).toBeCloseTo(0.5);
  });
});

describe('fun animations', () => {
  it('shaker shows percent, then FULL at the target', () => {
    const { rerender } = render(<ShakerMeter value={79} target={130} />);
    expect(screen.getByText('61%')).toBeTruthy();
    expect(screen.getByLabelText('Protein shaker 61 percent full')).toBeTruthy();
    rerender(<ShakerMeter value={135} target={130} />);
    expect(screen.getByText('FULL')).toBeTruthy();
    expect(screen.getByTestId('protein-shaker').props.accessibilityValue.now).toBe(100);
  });

  it('water tile adds on tap, removes on long press, ticks at the goal', () => {
    const add = jest.fn();
    const remove = jest.fn();
    const { rerender } = render(<WaterTile glasses={3} goal={8} onAdd={add} onRemove={remove} />);
    expect(screen.getByTestId('water-count')).toHaveTextContent('3');
    fireEvent.press(screen.getByTestId('water-tile'));
    fireEvent(screen.getByTestId('water-tile'), 'longPress');
    expect(add).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledTimes(1);
    rerender(<WaterTile glasses={8} goal={8} onAdd={add} onRemove={remove} />);
    expect(screen.getByText('Goal hit')).toBeTruthy();
  });

  it('fist bump calls back and is disabled on your own row', () => {
    const fn = jest.fn();
    render(<FistBump name="Kabir K." bumps={2} on={false} me={false} onPress={fn} testID="b" />);
    fireEvent.press(screen.getByTestId('b'));
    expect(fn).toHaveBeenCalled();
    expect(screen.getByLabelText('Fist bump Kabir K., 2 so far')).toBeTruthy();
    screen.unmount();
    render(<FistBump name="Me" bumps={4} on={false} me onPress={fn} testID="m" />);
    expect(screen.getByLabelText('4 fist bumps for you').props.accessibilityState.disabled).toBe(true);
  });

  it('XP bar labels the new level after a level up', () => {
    render(<XPBar from={1595} to={1610} testID="x" />);
    expect(screen.getByLabelText('Level 4, 1,610 XP, 890 to level 5')).toBeTruthy();
    expect(screen.getByText('1,610 XP')).toBeTruthy();
  });

  it('voice blobs render idle and active', () => {
    const { rerender, toJSON } = render(<VoiceBlobs level={0} active={false} />);
    rerender(<VoiceBlobs level={0.8} active />);
    expect(toJSON()).toBeTruthy();
  });

  it('pull to lift renders the screen inside it', () => {
    render(
      <LiftScrollView onRefresh={async () => {}} testID="s">
        <Text>Hello</Text>
      </LiftScrollView>
    );
    expect(screen.getByText('Hello')).toBeTruthy();
    expect(screen.getByText('PULL TO LIFT', { includeHiddenElements: true })).toBeTruthy();
  });
});

describe('theme switch', () => {
  it('offers Light, Dark and Auto with Auto picked by default', () => {
    render(<AppearancePicker />);
    expect(screen.getByTestId('theme-system').props.accessibilityState.checked).toBe(true);
    expect(screen.getByLabelText('Light: Golden hour')).toBeTruthy();
    expect(screen.getByLabelText('Dark: Night session')).toBeTruthy();
  });

  it('stores the choice and a one-shot return tab', () => {
    expect(getThemePref()).toBe('system');
    saveThemePref('dark');
    expect(getThemePref()).toBe('dark');
    saveThemePref('system');
    expect(getThemePref()).toBe('system');
    setReturnTo('/(tabs)/you');
    expect(takeReturnTo()).toBe('/(tabs)/you');
    expect(takeReturnTo()).toBeNull();
  });
});
