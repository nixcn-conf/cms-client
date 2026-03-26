import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import * as AttendanceListContainerModule from './attendance-list.container';

const { AttendanceListContainer } = AttendanceListContainerModule;

const useAdminAttendanceMock = vi.fn((_: unknown) => ({
  isPending: false,
  data: {
    data: {
      total: 1,
      items: [
        {
          attendance_id: 'attendance-1',
          kyc_type: 'cnrid',
          user_info: {
            user_id: 'user-1',
            username: 'nvirellia',
            nickname: 'Noa Virellia',
            avatar: '',
          },
        },
      ],
    },
  },
}));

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

vi.mock('@/hooks/data/useAdminAttendance', () => ({
  useAdminAttendance: (params: unknown) => useAdminAttendanceMock(params),
}));

vi.mock('./attendance-list.view', () => ({
  AttendanceListView: (props: { attendees: { username: string; nickname: string }[] }) => {
    return <div>{props.attendees.map(row => `${row.username}:${row.nickname}`).join(',')}</div>;
  },
}));

describe('AttendanceListContainer', () => {
  it('renders attendee rows from the event attendance response shape', () => {
    const html = renderToStaticMarkup(<AttendanceListContainer eventId="event-1" />);

    expect(html).toContain('nvirellia');
    expect(html).toContain('Noa Virellia');
  });

  it('maps approved KYC filter to backend query value', () => {
    const mapKycStatusFilterToQuery = (AttendanceListContainerModule as Record<string, unknown>).mapKycStatusFilterToQuery;

    expect(mapKycStatusFilterToQuery).toBeTypeOf('function');
    expect((mapKycStatusFilterToQuery as (status: string | undefined) => string | undefined)('approved')).toBe('with_kyc');
  });
});
