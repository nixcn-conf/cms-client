import { createFileRoute, Outlet } from '@tanstack/react-router';
import { EventAdminTabs } from '@/components/admin/events/event-admin-tabs.view';

export const Route = createFileRoute('/_workbenchLayout/admin/events/$eventId')({
  component: RouteComponent,
});

function RouteComponent() {
  const { eventId } = Route.useParams();

  return (
    <div className="flex flex-col">
      <EventAdminTabs eventId={eventId} />
      <div className="flex-1 p-4 lg:p-6">
        <Outlet />
      </div>
    </div>
  );
}
