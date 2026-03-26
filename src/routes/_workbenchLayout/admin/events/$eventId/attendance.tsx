import { createFileRoute } from '@tanstack/react-router';
import { Suspense } from 'react';
import { AttendanceListContainer } from '@/components/admin/attendance/attendance-list.container';
import { AttendanceListSkeleton } from '@/components/admin/attendance/attendance-list.skeleton';

export const Route = createFileRoute('/_workbenchLayout/admin/events/$eventId/attendance')({
  component: RouteComponent,
});

function RouteComponent() {
  const { eventId } = Route.useParams();

  return (
    <Suspense fallback={<AttendanceListSkeleton />}>
      <AttendanceListContainer eventId={eventId} />
    </Suspense>
  );
}
