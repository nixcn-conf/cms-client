import { createFileRoute } from '@tanstack/react-router';
import { Suspense } from 'react';
import { EventAdminFormContainer } from '@/components/admin/events/event-admin-form.container';
import { EventAdminFormSkeleton } from '@/components/admin/events/event-admin-form.skeleton';

export const Route = createFileRoute('/_workbenchLayout/admin/events/new')({
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <Suspense fallback={<EventAdminFormSkeleton />}>
      <EventAdminFormContainer />
    </Suspense>
  );
}
