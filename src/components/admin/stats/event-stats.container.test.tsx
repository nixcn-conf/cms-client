import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { EventStatsContainer } from './event-stats.container';

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => vi.fn(),
}));

vi.mock('@/hooks/data/useUserInfo', () => ({
  useUserInfo: () => ({
    data: {
      data: {
        permission_level: 40,
      },
    },
  }),
}));

vi.mock('@/lib/permissions', () => ({
  canManageEvents: () => true,
}));

vi.mock('@/hooks/data/useEventStats', () => ({
  useEventStats: () => ({
    isPending: false,
    data: {
      data: {
        join_count: 1,
        checkin_count: 0,
        kyc_pass_rate: 100,
        agenda_submission_count: 0,
      },
    },
  }),
}));

describe('EventStatsContainer', () => {
  it('renders stats from the event stats response shape', () => {
    const html = renderToStaticMarkup(<EventStatsContainer eventId="event-1" />);

    expect(html).toContain('1');
    expect(html).toContain('100.0%');
  });
});
