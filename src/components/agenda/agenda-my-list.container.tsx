import type { MyAgendaRow } from './agenda-my-list.view';
import { Button } from '@/components/ui/button';
import { useAgendaMyList } from '@/hooks/data/useAgendaMyList';
import { base64ToUtf8 } from '@/lib/utils';
import { AgendaMyListSkeleton } from './agenda-my-list.skeleton';
import { AgendaMyListView } from './agenda-my-list.view';
import { AgendaSubmitDialogContainer } from './agenda-submit.dialog.container';

interface AgendaMyListContainerProps {
  eventId: string;
  eventStartTime: string;
  isAgendaPublished: boolean;
}

export function AgendaMyListContainer({
  eventId,
  eventStartTime,
  isAgendaPublished,
}: AgendaMyListContainerProps) {
  const { data, isPending } = useAgendaMyList(eventId);

  const isSubmissionBlocked = new Date().toISOString() >= eventStartTime || isAgendaPublished;

  const typedData = data as unknown as { agendas?: MyAgendaRow[] } | undefined;

  if (isPending || typedData === undefined) {
    return <AgendaMyListSkeleton />;
  }

  const agendas: MyAgendaRow[] = (typedData.agendas ?? []).map(a => ({
    ...a,
    description: a.description ? base64ToUtf8(a.description) : '',
  }));

  return (
    <AgendaMyListView
      agendas={agendas}
      isSubmissionBlocked={isSubmissionBlocked}
      renderEditAction={item => (
        <AgendaSubmitDialogContainer
          eventId={eventId}
          agendaId={item.agenda_id}
          defaultValues={{ name: item.name, description: item.description }}
          eventStartTime={eventStartTime}
          isAgendaPublished={isAgendaPublished}
          trigger={<Button variant="outline" size="sm">编辑</Button>}
        />
      )}
    />
  );
}
