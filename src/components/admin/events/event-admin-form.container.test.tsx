import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EventAdminFormContainer } from './event-admin-form.container';

const navigateMock = vi.fn();
const updateEventMock = vi.fn().mockResolvedValue({});
const updateGuideMock = vi.fn().mockResolvedValue({});
let capturedOnSubmit: undefined | ((values: any) => Promise<void>);

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => navigateMock,
}));

vi.mock('@/hooks/data/useUserInfo', () => ({
  useUserInfo: () => ({
    data: { data: { permission_level: 40 } },
  }),
}));

vi.mock('@/lib/permissions', () => ({
  canManageEvents: () => true,
}));

vi.mock('@/hooks/data/useAdminEventDetail', () => ({
  useAdminEventDetail: () => ({
    isPending: false,
    data: {
      data: {
        event_id: 'event-1',
        name: 'Event',
        subtitle: '',
        description: '',
        thumbnail: '',
        start_time: '2026-02-13T18:30:00.000Z',
        end_time: '2026-07-14T18:39:00.000Z',
        type: 'official',
        enable_kyc: true,
        is_agenda_published: false,
      },
    },
  }),
}));

vi.mock('@/hooks/data/useAdminAgendaList', () => ({
  useAdminAgendaList: () => ({ data: { agendas: [] } }),
}));

vi.mock('@/hooks/data/useAdminEventMutations', () => ({
  useCreateEvent: () => ({ mutateAsync: vi.fn() }),
  useUpdateEvent: () => ({ mutateAsync: updateEventMock }),
  useCreateGuide: () => ({ mutateAsync: vi.fn() }),
  useUpdateGuide: () => ({ mutateAsync: updateGuideMock }),
}));

vi.mock('./event-admin-form.view', () => ({
  EventAdminFormView: (props: any) => {
    capturedOnSubmit = props.onSubmit;
    return null;
  },
}));

vi.mock('./event-admin-form.skeleton', () => ({
  EventAdminFormSkeleton: () => null,
}));

vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn() }),
}));

describe('EventAdminFormContainer', () => {
  beforeEach(() => {
    capturedOnSubmit = undefined;
    updateEventMock.mockClear();
    updateGuideMock.mockClear();
  });

  it('sends edit-mode save fields through event/update without calling event/guide', async () => {
    renderToStaticMarkup(<EventAdminFormContainer eventId="event-1" />);

    await capturedOnSubmit?.({
      name: 'Event',
      subtitle: '',
      description: '',
      thumbnail: '',
      start_time: '2026-02-13T18:30',
      end_time: '2026-07-14T18:39',
      attendance_guide: '',
      type: 'official',
      enable_kyc: true,
      is_agenda_published: true,
    });

    expect(updateEventMock).toHaveBeenCalledWith({
      body: {
        event_id: 'event-1',
        name: 'Event',
        subtitle: '',
        description: '',
        thumbnail: '',
        start_time: '2026-02-13T18:30',
        end_time: '2026-07-14T18:39',
        attendance_guide: '',
        is_agenda_published: true,
      },
    });
    expect(updateGuideMock).not.toHaveBeenCalled();
  });
});
