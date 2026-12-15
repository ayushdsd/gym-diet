/**
 * Golden Hour Pro "power moves": they render their numbers and labels, and stay readable
 * with reduce motion on (end state, no movement).
 */
import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { LoggedStamp, PlateLoad, SlamNumber, StreakBand, TicketBar } from '../components/power/Power';

describe('power moves', () => {
  it('SlamNumber shows the value in Indian grouping and updates', () => {
    const { rerender } = render(<SlamNumber value={1415} testID="n" />);
    expect(screen.getByTestId('n')).toHaveTextContent('1,415');
    rerender(<SlamNumber value={123456} testID="n" />);
    expect(screen.getByTestId('n')).toHaveTextContent('1,23,456');
  });

  it('TicketBar reports progress, capped at 100', () => {
    render(<TicketBar value={0.5} accessibilityLabel="cal" />);
    expect(screen.getByLabelText('cal').props.accessibilityValue.now).toBe(50);
    screen.unmount();
    render(<TicketBar value={1.7} accessibilityLabel="cal" />);
    expect(screen.getByLabelText('cal').props.accessibilityValue.now).toBe(100);
  });

  it('StreakBand names the streak and freezes, or invites a first log', () => {
    render(<StreakBand days={12} freezes={2} />);
    expect(screen.getByText('DAY 12 STREAK')).toBeTruthy();
    expect(screen.getByLabelText('12 day streak, 2 streak freezes')).toBeTruthy();
    screen.unmount();
    render(<StreakBand days={0} freezes={1} />);
    expect(screen.getByText('START YOUR STREAK')).toBeTruthy();
  });

  it('LoggedStamp shows LOGGED and the XP', () => {
    render(<LoggedStamp xp={10} />);
    expect(screen.getByText('LOGGED')).toBeTruthy();
    expect(screen.getByText('+10 XP')).toBeTruthy();
  });

  it('PlateLoad loads 0 to 4 plates from the day fill', () => {
    render(<PlateLoad value={0.51} />);
    expect(screen.getByLabelText('2 of 4 plates loaded for today')).toBeTruthy();
    screen.unmount();
    render(<PlateLoad value={2} />);
    expect(screen.getByLabelText('4 of 4 plates loaded for today')).toBeTruthy();
    screen.unmount();
    render(<PlateLoad value={NaN} />);
    expect(screen.getByLabelText('0 of 4 plates loaded for today')).toBeTruthy();
  });
});
