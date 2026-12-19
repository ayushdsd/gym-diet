/** Gym hub on the Gym tab: brand card, membership pass, announcements, events. */
import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { Announcements, EventsRail, GymBrandCard, MembershipPass, onBrand } from '../components/gym/GymHub';
import type { GymHub } from '../services/api';

const hub = (over: Partial<GymHub> = {}): GymHub => ({
  gym: { id: 1, name: 'Iron Republic Fitness', location: 'Delhi', brand_color: '#1F3FBF', tagline: 'Train hard', logo_url: null, address: null, hours: '5 AM - 11 PM', phone: '+91 98110 22334', whatsapp: null, maps_url: null },
  announcements: [],
  events: [],
  membership: null,
  ...over,
});

describe('gym hub', () => {
  it('picks readable text on the gym colour', () => {
    expect(onBrand('#1F3FBF')).toBe('#FFF6EC');
    expect(onBrand('#FFD400')).toBe('#0D0B09');
  });

  it('brand card shows name, monogram and only the contact actions the gym set', () => {
    render(<GymBrandCard hub={hub()} />);
    expect(screen.getByText('Iron Republic Fitness')).toBeTruthy();
    expect(screen.getByText('IR')).toBeTruthy();
    expect(screen.getByLabelText('Call')).toBeTruthy();
    expect(screen.queryByLabelText('WhatsApp')).toBeNull();
  });

  it('membership pass shows days left, or a hint when not linked', () => {
    const { rerender } = render(<MembershipPass hub={hub()} />);
    expect(screen.getByTestId('membership-empty')).toBeTruthy();
    rerender(
      <MembershipPass
        hub={hub({ membership: { plan_name: 'Quarterly Pro', member_code: 'IRF-0421', started_on: '2026-10-28', expires_on: '2027-01-26', days_left: 5, total_days: 90, status: 'renew_soon', perks: ['Steam room'] } })}
      />
    );
    expect(screen.getByText('5')).toBeTruthy();
    expect(screen.getByText('Renew soon')).toBeTruthy();
    expect(screen.getByText('ID IRF-0421')).toBeTruthy();
  });

  it('announcements and events hide when empty and show posts otherwise', () => {
    const { toJSON } = render(<Announcements hub={hub()} />);
    expect(toJSON()).toBeNull();
    const post = { id: 1, kind: 'announcement' as const, title: 'Closed on 25 Dec', body: null, tag: 'Timings', pinned: true, starts_at: null, place: null, created_at: new Date().toISOString() };
    render(<Announcements hub={hub({ announcements: [post] })} />);
    expect(screen.getByText('PINNED')).toBeTruthy();
    expect(screen.getByText('Closed on 25 Dec')).toBeTruthy();
    render(<EventsRail hub={hub({ events: [{ ...post, id: 2, kind: 'event', title: 'Zumba', starts_at: '2026-12-24T12:30:00Z', place: 'Studio 2' }] })} />);
    expect(screen.getByText('Zumba')).toBeTruthy();
    expect(screen.getByText('Studio 2')).toBeTruthy();
  });
});
