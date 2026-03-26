import { createFileRoute } from '@tanstack/react-router';
import { Suspense } from 'react';
import { EventAdminListContainer } from '@/components/admin/events/event-admin-list.container';
import { EventAdminListSkeleton } from '@/components/admin/events/event-admin-list.skeleton';

export const Route = createFileRoute('/_workbenchLayout/admin/events/')({
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <Suspense fallback={<EventAdminListSkeleton />}>
      <EventAdminListContainer />
    </Suspense>
  );
}
