import type { EventInfo } from '../types';
import { useNavigate } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { useEvents } from '@/hooks/data/useEvents';
import { isInDateRange } from '@/lib/utils';
import { CheckinQrDialogContainer } from '../../checkin/checkin-qr.dialog.container';
import { Button } from '../../ui/button';
import { DialogTrigger } from '../../ui/dialog';
import { Tabs, TabsList, TabsTrigger } from '../../ui/tabs';
import { EventJoinDialogContainer } from '../event-join.dialog.container';
import { KycDialogContainer } from '../kyc/kyc.dialog.container';
import { toEventInfo } from '../types';
import { EventGridSkeleton } from './event-grid.skeleton';
import { EventGridView } from './event-grid.view';

function EventGridFooter({ event }: { event: EventInfo }) {
  const navigate = useNavigate();
  const isOutOfDateRange = !isInDateRange(event.startTime, event.endTime);
  const canCheckIn = !isOutOfDateRange && !event.isCheckedIn;

  if (event.isJoined) {
    return (
      <div className="flex w-full flex-row justify-between gap-3">
        <CheckinQrDialogContainer event={event}>
          <DialogTrigger asChild>
            <Button className="flex-1" disabled={!canCheckIn}>
              {isOutOfDateRange && '未到签到时间'}
              {event.isCheckedIn && '已签到'}
              {canCheckIn && '签到'}
            </Button>
          </DialogTrigger>
        </CheckinQrDialogContainer>
        <Button className="flex-1" variant="outline" onClick={() => void navigate({ to: '/events/$eventId', params: { eventId: event.eventId } })}>
          活动详情
        </Button>
      </div>
    );
  }

  const Container = event.requireKyc ? KycDialogContainer : EventJoinDialogContainer;

  return (
    <div className="flex w-full flex-row justify-between gap-3">
      <Container event={event}>
        <DialogTrigger asChild>
          <Button className="flex-1">加入活动</Button>
        </DialogTrigger>
      </Container>
      <Button className="flex-1" variant="outline" onClick={() => void navigate({ to: '/events/$eventId', params: { eventId: event.eventId } })}>
        活动详情
      </Button>
    </div>
  );
}

export function EventGridContainer() {
  const { data, isLoading } = useEvents();
  const [filter, setFilter] = useState<'all' | 'joined'>('all');
  const showJoinedOnly = filter === 'joined';

  const events = useMemo(() => {
    return data?.pages.flatMap(page => page.data?.items ?? []).map(toEventInfo) ?? [];
  }, [data]);

  const filteredEvents = useMemo(
    () => showJoinedOnly ? events.filter(event => event.isJoined) : events,
    [events, showJoinedOnly],
  );

  return (
    isLoading
      ? <EventGridSkeleton />
      : (
          <div className="flex flex-col gap-4">
            <Tabs value={filter} onValueChange={value => setFilter(value as 'all' | 'joined')} className="gap-0">
              <TabsList className="w-full sm:w-auto">
                <TabsTrigger className="flex-1 sm:min-w-24" value="all">全部活动</TabsTrigger>
                <TabsTrigger className="flex-1 sm:min-w-24" value="joined">已加入</TabsTrigger>
              </TabsList>
            </Tabs>

            <EventGridView
              events={filteredEvents}
              emptyTitle={showJoinedOnly ? '暂无已加入活动' : undefined}
              emptyDescription={showJoinedOnly ? '你还没有加入任何活动，先去浏览并加入感兴趣的活动吧。' : undefined}
              footer={event => <EventGridFooter event={event} />}
            />
          </div>
        )
  );
}
