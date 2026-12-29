/**
 * Coach tab: library search and filters, the muscle map, the exercise page and its credits.
 */
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';

jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
const mockPush = jest.fn();
const mockSetParams = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  router: { back: jest.fn(), replace: jest.fn(), push: (...a: any[]) => mockPush(...a), canGoBack: () => true },
  useRouter: () => ({ back: jest.fn(), replace: jest.fn(), push: mockPush, setParams: mockSetParams, canGoBack: () => true }),
  useLocalSearchParams: () => mockParams,
  useFocusEffect: jest.fn(),
}));
jest.mock('expo-image', () => ({ Image: () => null }));
jest.mock('expo-video', () => ({
  useVideoPlayer: () => ({ play: jest.fn() }),
  VideoView: () => null,
}));

import { EMPTY_FILTERS, EXERCISES, filterExercises, getExercise, hitsMuscle, mediaUrl, similarExercises } from '../utils/exercises';

describe('exercise library data', () => {
  it('only lists exercises with credited media', () => {
    expect(EXERCISES.length).toBeGreaterThan(120);
    for (const e of EXERCISES) {
      expect(e.photos.length > 0 || !!e.video).toBe(true);
      expect(e.credits.every((c) => c.author.trim().length > 0 && c.license.startsWith('CC'))).toBe(true);
    }
  });

  it('builds media URLs on our own server', () => {
    expect(mediaUrl('exercises/73/1.webp')).toMatch(/\/media\/exercises\/73\/1\.webp$/);
    expect(mediaUrl('x')).not.toContain('wger.de');
  });
});

describe('filterExercises', () => {
  it('finds desi and everyday words', () => {
    expect(filterExercises({ ...EMPTY_FILTERS, query: 'dand' }).map((e) => e.id)).toContain(1080);
    expect(filterExercises({ ...EMPTY_FILTERS, query: 'bench' })[0].name.toLowerCase()).toContain('bench');
    expect(filterExercises({ ...EMPTY_FILTERS, query: 'chhati' }).every((e) => e.group === 'chest')).toBe(true);
  });

  it('filters by group, equipment and tapped muscle', () => {
    const chest = filterExercises({ ...EMPTY_FILTERS, group: 'chest', equipment: 'dumbbell' });
    expect(chest.length).toBeGreaterThan(0);
    expect(chest.every((e) => e.group === 'chest' && e.equipment.includes('dumbbell'))).toBe(true);
    const quads = filterExercises({ ...EMPTY_FILTERS, muscle: 'quadriceps' });
    expect(quads.length).toBeGreaterThan(5);
    expect(quads.every((e) => hitsMuscle(e, 'quadriceps', true))).toBe(true);
  });

  it('suggests swaps that train the same muscle', () => {
    const bench = getExercise(73)!;
    const swaps = similarExercises(bench);
    expect(swaps.length).toBeGreaterThan(2);
    expect(swaps.every((s) => s.id !== 73 && hitsMuscle(s, 'chest', true))).toBe(true);
  });
});

describe('Coach screen', () => {
  const Coach = require('../app/(tabs)/coach').default;

  it('searches, shows a count and opens an exercise', () => {
    render(<Coach />);
    expect(screen.getByText(`${EXERCISES.length} EXERCISES`)).toBeTruthy();
    fireEvent.changeText(screen.getByTestId('exercise-search'), 'hindu push');
    expect(screen.getByText('1 EXERCISE')).toBeTruthy();
    fireEvent.press(screen.getByTestId('exercise-1080'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/(tabs)/exercise', params: { id: '1080' } });
  });

  it('opens the AI coach chat', () => {
    render(<Coach />);
    fireEvent.press(screen.getByTestId('ask-coach'));
    expect(mockPush).toHaveBeenCalledWith('/(tabs)/ai-chat');
  });
});

describe('Exercise screen', () => {
  const ExerciseScreen = require('../app/(tabs)/exercise').default;

  it('shows steps, muscles and every credit', () => {
    mockParams = { id: '73' };
    render(<ExerciseScreen />);
    expect(screen.getByText('Barbell bench press')).toBeTruthy();
    expect(screen.getByText('Muscles')).toBeTruthy();
    // Bench press has 3D, so the media card opens on it; the video is one tab over.
    fireEvent.press(screen.getByTestId('media-tab-video'));
    expect(screen.getByTestId('play-video')).toBeTruthy();
    expect(screen.getByText(/Everkinetic, via/)).toBeTruthy();
    expect(screen.getByText(/Goulart, via/)).toBeTruthy();
    fireEvent.press(screen.getByTestId('all-credits'));
    expect(mockPush).toHaveBeenCalledWith('/(tabs)/credits');
  });

  it('handles a missing exercise', () => {
    mockParams = { id: '999999' };
    render(<ExerciseScreen />);
    expect(screen.getByText('Exercise not found')).toBeTruthy();
  });
});
