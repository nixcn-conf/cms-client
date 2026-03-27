import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { AgendaListView } from './agenda-list.view';

vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, params, className, children }: { to: string, params: { userId: string }, className?: string, children: React.ReactNode }) => (
    <a href={to.replace('$userId', params.userId)} className={className}>
      {children}
    </a>
  ),
}));

function renderAgendaListView() {
  return renderToStaticMarkup(
    <AgendaListView
      agendas={[
        {
          agenda_id: 'agenda-1',
          attendance_id: 'attendance-1',
          name: 'Agenda 1',
          description: 'desc',
          status: 'pending',
          start_time: '',
          end_time: '',
          user_profile: {
            nickname: '小诺',
            username: 'noa',
            user_id: 'user-1',
          },
        } as any,
      ]}
      isPublished={false}
      eventStartTime=""
      eventEndTime=""
      onApprove={() => {}}
      onReject={() => {}}
      onSchedule={() => {}}
      onEdit={() => {}}
    />,
  );
}

describe('AgendaListView', () => {
  it('renders submitter nickname before username', () => {
    const html = renderAgendaListView();

    expect(html).toContain('小诺');
    expect(html).not.toContain('>noa<');
  });

  it('links submitter nickname to the user profile', () => {
    const html = renderAgendaListView();

    expect(html).toContain('href="/profile/user-1"');
    expect(html).toContain('>小诺<');
  });
});
