import { createFileRoute } from '@tanstack/react-router';
import { Suspense } from 'react';
import { EventStatsContainer } from '@/components/admin/stats/event-stats.container';
import { EventStatsSkeleton } from '@/components/admin/stats/event-stats.skeleton';

export const Route = createFileRoute('/_workbenchLayout/admin/events/$eventId/stats')({
  component: RouteComponent,
});

function RouteComponent() {
  const { eventId } = Route.useParams();

  return (
    <Suspense fallback={<EventStatsSkeleton />}>
      <EventStatsContainer eventId={eventId} />
    </Suspense>
  );
}
