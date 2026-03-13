import { createFileRoute, Navigate } from '@tanstack/react-router';

export const Route = createFileRoute('/_workbenchLayout/joined-events')({
  component: RouteComponent,
});

function RouteComponent() {
  return <Navigate to="/events" />;
}
