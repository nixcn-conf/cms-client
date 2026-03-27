import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { getAgendaListQueryKey } from '@/client/@tanstack/react-query.gen';
import { AgendaListContainer } from './agenda-list.container';

const invalidateQueriesMock = vi.fn();
const reviewMutateAsyncMock = vi.fn();
const capturedProps: { onApprove?: (agendaId: string) => void } = {};
const useAdminAgendaListMock = vi.fn((_: string, __: boolean) => ({
  isPending: false,
  data: {
    data: null,
  },
}));

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => vi.fn(),
}));

vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({
    invalidateQueries: invalidateQueriesMock,
  }),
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

vi.mock('@/hooks/data/useAdminAgendaList', () => ({
  useAdminAgendaList: (eventId: string, enabled: boolean) => useAdminAgendaListMock(eventId, enabled),
}));

vi.mock('@/hooks/data/useAdminEventDetail', () => ({
  useAdminEventDetail: () => ({
    isPending: false,
    data: {
      data: {
        is_agenda_published: false,
        start_time: '',
        end_time: '',
      },
    },
  }),
}));

vi.mock('@/hooks/data/useAdminAgendaMutations', () => ({
  useReviewAgenda: () => ({ mutateAsync: reviewMutateAsyncMock }),
  useScheduleAgenda: () => ({ mutateAsync: vi.fn() }),
  useAdminEditAgenda: () => ({ mutateAsync: vi.fn() }),
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock('./agenda-list.view', () => ({
  AgendaListView: (props: { onApprove: (agendaId: string) => void, agendas?: unknown[] }) => {
    capturedProps.onApprove = props.onApprove;
    return props.agendas?.length ? null : '暂无议程提交';
  },
}));

describe('AgendaListContainer', () => {
  it('renders empty state when agenda list response data is null', () => {
    const html = renderToStaticMarkup(<AgendaListContainer eventId="event-1" />);

    expect(html).toContain('暂无议程提交');
  });

  it('invalidates the admin agenda list query after approving an agenda', async () => {
    useAdminAgendaListMock.mockReturnValueOnce({
      isPending: false,
      data: {
        data: [{
          agenda_id: 'agenda-1',
          attendance_id: 'attendance-1',
          name: 'Agenda 1',
          description: '',
          status: 'pending',
          start_time: '',
          end_time: '',
          user_profile: {
            nickname: '小诺',
            username: 'noa',
            user_id: 'user-1',
          },
        }] as any,
      },
    });
    reviewMutateAsyncMock.mockResolvedValueOnce({});

    renderToStaticMarkup(<AgendaListContainer eventId="event-1" />);
    await capturedProps.onApprove?.('agenda-1');

    expect(invalidateQueriesMock).toHaveBeenCalledWith({
      queryKey: getAgendaListQueryKey({
        query: { event_id: 'event-1' },
      }),
    });
  });
});
