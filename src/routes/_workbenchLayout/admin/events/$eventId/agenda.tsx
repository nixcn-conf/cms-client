import { createFileRoute } from '@tanstack/react-router';
import { Suspense } from 'react';
import { AgendaListContainer } from '@/components/admin/agenda/agenda-list.container';
import { AgendaListSkeleton } from '@/components/admin/agenda/agenda-list.skeleton';

export const Route = createFileRoute('/_workbenchLayout/admin/events/$eventId/agenda')({
  component: RouteComponent,
});

function RouteComponent() {
  const { eventId } = Route.useParams();

  return (
    <Suspense fallback={<AgendaListSkeleton />}>
      <AgendaListContainer eventId={eventId} />
    </Suspense>
  );
}
