/**
 * 3D exercises: which exercises get 3D, the off switch from the server, the 3D tab of the exercise
 * page (form check, body, slow motion), and every fallback to the photos and video.
 */
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
const mockPush = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  router: { back: jest.fn(), replace: jest.fn(), push: (...a: any[]) => mockPush(...a), canGoBack: () => true },
  useRouter: () => ({ back: jest.fn(), replace: jest.fn(), push: mockPush, setParams: jest.fn(), canGoBack: () => true }),
  useLocalSearchParams: () => mockParams,
  useFocusEffect: jest.fn(),
}));
jest.mock('expo-image', () => ({ Image: () => null }));
jest.mock('expo-video', () => ({ useVideoPlayer: () => ({ play: jest.fn() }), VideoView: () => null }));

import { EXERCISES } from '../utils/exercises';
import { dataUrl, isManifest, resetThreeDForTests, threeDFor, useThreeD } from '../utils/threeD';
import { parseEvent, playerPage } from '../components/three-d/protocol';
import bundled from '../assets/exercises/three_d.json';

const injected: string[] = require('react-native-webview').__injected;
const commands = () =>
  injected.map((js) => {
    const m = js.match(/window\.spotter3d\((.*)\);true;$/);
    return m ? JSON.parse(m[1]) : null;
  });
const lastCommand = (type: string) => [...commands()].reverse().find((c) => c?.type === type);

function playerSays(event: object) {
  act(() => {
    screen.getByTestId('three-d-player').props.onMessage({ nativeEvent: { data: JSON.stringify(event) } });
  });
}

beforeEach(async () => {
  injected.length = 0;
  resetThreeDForTests();
  await AsyncStorage.clear();
  (global.fetch as jest.Mock).mockImplementation(() => Promise.reject(new Error('offline')));
});

describe('3D data', () => {
  it('ships 3D for most of the library, each matched to a real exercise', () => {
    const ids = Object.keys(bundled.exercises);
    expect(ids.length).toBeGreaterThanOrEqual(100);
    const library = new Set(EXERCISES.map((e) => String(e.id)));
    expect(ids.every((id) => library.has(id))).toBe(true);
    for (const x of Object.values(bundled.exercises)) {
      for (const m of x.mistakes) expect(m.fix.length).toBeGreaterThan(10);
    }
  });

  it('hides 3D when the server switches it off or the phone cannot draw it', () => {
    const state = useThreeD.getState();
    expect(threeDFor(state, 73)?.clip).toBe('barbell-bench-press');
    expect(threeDFor(state, 1080)).toBeNull(); // Hindu push-up has no correct 3D match
    expect(threeDFor({ ...state, unsupported: true }, 73)).toBeNull();
    expect(threeDFor({ ...state, manifest: { enabled: false, exercises: state.manifest.exercises } }, 73)).toBeNull();
  });

  it('downloads files from our own API', () => {
    expect(dataUrl({ enabled: true, base: '/3d/v1/', exercises: {} })).toMatch(/^https?:\/\/.+\/3d\/v1$/);
    expect(dataUrl({ enabled: true, base: '/3d/v1/', exercises: {} })).not.toContain('github');
  });

  it('checks manifests before trusting them', () => {
    expect(isManifest({ enabled: true, exercises: {} })).toBe(true);
    expect(isManifest({ exercises: {} })).toBe(false);
    expect(isManifest('nope')).toBe(false);
  });

  it('takes the off switch from the server and remembers it', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({ ok: true, json: async () => ({ enabled: false, exercises: {} }) });
    await act(() => useThreeD.getState().init());
    expect(threeDFor(useThreeD.getState(), 73)).toBeNull();
    expect(JSON.parse((await AsyncStorage.getItem('three_d_manifest'))!).enabled).toBe(false);
    // Next launch, offline: still off
    resetThreeDForTests();
    (global.fetch as jest.Mock).mockImplementation(() => Promise.reject(new Error('offline')));
    await act(() => useThreeD.getState().init());
    expect(threeDFor(useThreeD.getState(), 73)).toBeNull();
  });

  it('keeps working offline with the copy inside the app', async () => {
    await act(() => useThreeD.getState().init());
    expect(threeDFor(useThreeD.getState(), 73)).not.toBeNull();
  });
});

describe('player page', () => {
  it('starts with the first exercise written in, safely', () => {
    const html = playerPage({
      data: 'https://api/3d/v1',
      clip: 'x</script><script>alert(1)',
      sex: 'male',
      opacity: [1],
      accent: '#FF5A1F',
      background: null,
      speed: 1,
      playing: true,
    });
    expect(html).toContain('window.SPOTTER_3D=');
    expect(html).not.toContain('</script><script>alert');
    expect(html.indexOf('SPOTTER_3D=')).toBeLessThan(html.indexOf('player</script>'));
  });

  it('ships a player script that runs as written', () => {
    const { PLAYER_HTML } = jest.requireActual('../components/three-d/playerHtml');
    const start = PLAYER_HTML.indexOf('<!--SPOTTER_3D_INIT--><script>');
    expect(start).toBeGreaterThan(0);
    const script = PLAYER_HTML.slice(start + '<!--SPOTTER_3D_INIT--><script>'.length, PLAYER_HTML.lastIndexOf('</script>'));
    expect(script.length).toBeGreaterThan(100000);
    expect(() => new Function(script)).not.toThrow(); // a syntax error here means a blank 3D stage
    expect(PLAYER_HTML.length).toBeLessThan(800 * 1024);
  });

  it('ignores messages that are not from the player', () => {
    expect(parseEvent('{"type":"loaded","clip":"a","sex":"male","ms":1}')).toEqual({ type: 'loaded', clip: 'a', sex: 'male', ms: 1 });
    expect(parseEvent('not json')).toBeNull();
    expect(parseEvent({ type: 'x' })).toBeNull();
  });
});

describe('Exercise page with 3D', () => {
  const ExerciseScreen = require('../app/(tabs)/exercise').default;

  it('opens on 3D with tabs for the video and photos', () => {
    mockParams = { id: '73' };
    render(<ExerciseScreen />);
    expect(screen.getByTestId('media-tab-3d').props.accessibilityState.selected).toBe(true);
    expect(screen.getByTestId('media-tab-video')).toBeTruthy();
    expect(screen.getByTestId('media-tab-photos')).toBeTruthy();
    expect(screen.getByTestId('three-d-player')).toBeTruthy();
    expect(screen.getByText('LOADING 3D')).toBeTruthy();
    expect(screen.queryByTestId('play-video')).toBeNull();
    expect(screen.getByText(/TalktoFit 3D Exercises by Mustafa Cihat Aykaş/)).toBeTruthy();

    // The page carries the first exercise, so the player starts loading at once
    const html: string = screen.getByTestId('three-d-player').props.source.html;
    expect(html).toContain('"clip":"barbell-bench-press"');
    expect(html).toContain('"sex":"male"');

    fireEvent.press(screen.getByTestId('media-tab-photos'));
    expect(screen.queryByTestId('three-d-player')).toBeNull(); // the WebView is gone, nothing keeps drawing
    fireEvent.press(screen.getByTestId('media-tab-3d'));
    expect(screen.getByTestId('three-d-player')).toBeTruthy();
  });

  it('shows a mistake, then the right way from the same angle', () => {
    mockParams = { id: '73' };
    render(<ExerciseScreen />);
    playerSays({ type: 'ready' });
    playerSays({ type: 'loaded', clip: 'barbell-bench-press', sex: 'male', ms: 300 });
    expect(screen.queryByText('LOADING 3D')).toBeNull(); // screen readers don't hear "loading" over a moving body

    fireEvent.press(screen.getByTestId('form-flare'));
    expect(lastCommand('compare')).toEqual({ type: 'compare', mistake: { id: 'flare', region: 'elbows' }, wrong: true });
    expect(screen.getByText('Elbows flare out')).toBeTruthy();
    expect(screen.getByText(/Fix: Keep the elbows tucked/)).toBeTruthy();
    expect(screen.getAllByText('MISTAKE').length).toBe(2); // the badge on the stage and the caption

    fireEvent.press(screen.getByTestId('form-right'));
    expect(lastCommand('compare')).toEqual({ type: 'compare', mistake: { id: 'flare', region: 'elbows' }, wrong: false });
    expect(screen.getByText('RIGHT WAY')).toBeTruthy();
    expect(screen.getByText('DO THIS INSTEAD')).toBeTruthy();

    fireEvent.press(screen.getByTestId('form-right'));
    expect(lastCommand('compare')).toEqual({ type: 'compare', mistake: null, wrong: false });
  });

  it('switches body, slow motion and pause', () => {
    mockParams = { id: '73' };
    render(<ExerciseScreen />);
    playerSays({ type: 'loaded', clip: 'barbell-bench-press', sex: 'male', ms: 300 });
    fireEvent.press(screen.getByTestId('three-d-female'));
    expect(lastCommand('load')).toMatchObject({ type: 'load', clip: 'barbell-bench-press', sex: 'female' });
    expect(screen.getByText('LOADING 3D')).toBeTruthy();
    fireEvent.press(screen.getByTestId('three-d-slow'));
    expect(lastCommand('speed')).toEqual({ type: 'speed', value: 0.5 });
    fireEvent.press(screen.getByTestId('three-d-play'));
    expect(lastCommand('pause')).toEqual({ type: 'pause' });
    // put the session choices back for the other tests
    fireEvent.press(screen.getByTestId('three-d-slow'));
    fireEvent.press(screen.getByTestId('three-d-male'));
  });

  it('offers Try again when the download fails', () => {
    mockParams = { id: '73' };
    render(<ExerciseScreen />);
    playerSays({ type: 'error', during: 'load', message: '503' });
    expect(screen.getByText('3D DIDN’T LOAD')).toBeTruthy();
    fireEvent.press(screen.getByTestId('three-d-retry'));
    expect(screen.getByText('LOADING 3D')).toBeTruthy();
  });

  it('falls back to video and photos for good on a phone without WebGL 2', async () => {
    mockParams = { id: '73' };
    render(<ExerciseScreen />);
    playerSays({ type: 'error', during: 'webgl', message: 'WebGL 2 is not available' });
    expect(screen.queryByTestId('media-tab-3d')).toBeNull();
    expect(screen.getByTestId('play-video')).toBeTruthy();
    expect(await AsyncStorage.getItem('three_d_unsupported')).toBe('1');
  });

  it('keeps the old page for exercises without 3D', () => {
    mockParams = { id: '1080' };
    render(<ExerciseScreen />);
    expect(screen.queryByTestId('media-tab-3d')).toBeNull();
    expect(screen.queryByTestId('three-d-player')).toBeNull();
  });
});

describe('Coach list', () => {
  const Coach = require('../app/(tabs)/coach').default;

  it('marks 3D exercises and filters to them', () => {
    render(<Coach />);
    const count = Object.keys(bundled.exercises).length;
    expect(screen.getByText(`${EXERCISES.length} exercises · ${count} in 3D`)).toBeTruthy();
    expect(screen.getByTestId('badge-3d-73')).toBeTruthy();
    fireEvent.press(screen.getByTestId('filter-3d'));
    expect(screen.getByText(`${count} EXERCISES`)).toBeTruthy();
    expect(screen.queryByTestId('exercise-1080')).toBeNull();
  });

  it('shows no 3D at all when the server switched it off', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({ ok: true, json: async () => ({ enabled: false, exercises: {} }) });
    render(<Coach />);
    await act(async () => {
      await useThreeD.getState().init();
    });
    expect(screen.getByText(`${EXERCISES.length} exercises · photos & videos`)).toBeTruthy();
    expect(screen.queryByTestId('filter-3d')).toBeNull();
    expect(screen.queryByTestId('badge-3d-73')).toBeNull();
  });
});
