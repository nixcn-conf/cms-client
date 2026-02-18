import { createFileRoute } from '@tanstack/react-router';
import { JoinedEventsContainer } from '@/components/events/joined-events.containers';

export const Route = createFileRoute('/_workbenchLayout/joined-events')({
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <div className="py-4 px-6 md:gap-6 md:py-6 h-full">
      <JoinedEventsContainer />
    </div>
  );
}
