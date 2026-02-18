import type { EventInfo } from './types';
import { useNavigate } from '@tanstack/react-router';
import { useJoinedEvents } from '@/hooks/data/useJoinedEvents';
import { isInDateRange } from '@/lib/utils';
import { CheckinQrDialogContainer } from '../checkin/checkin-qr.dialog.container';
import { Button } from '../ui/button';
import { DialogTrigger } from '../ui/dialog';
import { EventGridSkeleton } from './event-grid/event-grid.skeleton';
import { EventGridView } from './event-grid/event-grid.view';
import { toEventInfo } from './types';

export function JoinedEventGridFooter({ event }: { event: EventInfo }) {
  const isOutOfDateRange = !isInDateRange(event.startTime, event.endTime);
  const isCheckedIn = event.isCheckedIn;
  const canCheckIn = !isOutOfDateRange && !isCheckedIn;
  const navigate = useNavigate();
  return (
    <div className="flex flex-row justify-between w-full gap-4">
      <CheckinQrDialogContainer event={event}>
        <DialogTrigger asChild>
          <Button className="flex-1" disabled={!canCheckIn}>
            {isOutOfDateRange && '未到签到时间'}
            {isCheckedIn && '已签到'}
            {canCheckIn && '签到'}
          </Button>
        </DialogTrigger>
      </CheckinQrDialogContainer>
      <Button className="flex-1" onClick={() => void navigate({ to: `/events/$eventId`, params: { eventId: event.eventId } })}>查看详情</Button>
    </div>
  );
}

export function JoinedEventsContainer() {
  const { data, isLoading } = useJoinedEvents();

  return (
    isLoading
      ? <EventGridSkeleton />
      : (
          <EventGridView
            events={data.pages.flatMap(page => page.data ?? []).map(toEventInfo)}
            footer={event => (
              <JoinedEventGridFooter event={event} />
            )}
          />
        )
  );
}
