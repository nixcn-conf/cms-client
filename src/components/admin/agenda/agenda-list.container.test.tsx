import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { AgendaListContainer } from './agenda-list.container';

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
    invalidateQueries: vi.fn(),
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

vi.mock('@/hooks/data/useAdminAgendaMutations', () => ({
  useReviewAgenda: () => ({ mutateAsync: vi.fn() }),
  useScheduleAgenda: () => ({ mutateAsync: vi.fn() }),
  useAdminEditAgenda: () => ({ mutateAsync: vi.fn() }),
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

describe('AgendaListContainer', () => {
  it('renders empty state when agenda list response data is null', () => {
    const html = renderToStaticMarkup(<AgendaListContainer eventId="event-1" />);

    expect(html).toContain('暂无议程提交');
  });
});
