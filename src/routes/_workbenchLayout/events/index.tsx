import { createFileRoute } from '@tanstack/react-router';
import { Suspense } from 'react';
import { EventGridContainer } from '@/components/events/event-grid/event-grid.container';
import { NicknameNeededDialogContainer } from '@/components/events/nickname-needed.dialog.container';

export const Route = createFileRoute('/_workbenchLayout/events/')({
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <div className="py-4 px-6 md:gap-6 md:py-6 h-full">
      <Suspense fallback={<div />}>
        <NicknameNeededDialogContainer />
      </Suspense>
      <EventGridContainer />
    </div>
  );
}
