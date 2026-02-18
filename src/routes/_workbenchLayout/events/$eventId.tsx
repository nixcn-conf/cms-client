import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/_workbenchLayout/events/$eventId')({
  component: RouteComponent,
});

function RouteComponent() {
  return <div>Hello "/_workbenchLayout/events/$eventId"!</div>;
}
