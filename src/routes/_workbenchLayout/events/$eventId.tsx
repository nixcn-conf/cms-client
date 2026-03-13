import { createFileRoute } from '@tanstack/react-router';
import { Suspense } from 'react';
import { EventDetailContainer } from '@/components/events/event-detail.container';
import { EventDetailError } from '@/components/events/event-detail.error';
import { EventDetailSkeleton } from '@/components/events/event-detail.skeleton';
import { isRawError } from '@/lib/types';

export const Route = createFileRoute('/_workbenchLayout/events/$eventId')({
  component: RouteComponent,
  errorComponent: ({ error }) => {
    if (isRawError(error) && error.code === 404) {
      return <EventDetailError reason="该活动不存在或已被删除。" />;
    }

    return <EventDetailError reason="获取活动详情失败，请稍后重试。" />;
  },
});

function RouteComponent() {
  const { eventId } = Route.useParams();

  return (
    <Suspense fallback={<EventDetailSkeleton />}>
      <EventDetailContainer eventId={eventId} />
    </Suspense>
  );
}
