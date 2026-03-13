import type { EventInfo } from '@/components/events/types';
import { Link } from '@tanstack/react-router';
import dayjs from 'dayjs';
import { CalendarClock } from 'lucide-react';
import { CheckinQrDialogContainer } from '@/components/checkin/checkin-qr.dialog.container';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { DialogTrigger } from '@/components/ui/dialog';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';

export function CurrentEventCardView({ event }: { event?: EventInfo }) {
  return (
    <Card>
      <CardHeader>
        <CardAction>
          <Badge variant={event?.isCheckedIn ? 'secondary' : 'outline'}>
            {event ? '当前状态' : '暂无进行中'}
          </Badge>
        </CardAction>
        <CardTitle>当前参会状态</CardTitle>
        <CardDescription>
          优先处理正在进行或最接近开始的活动。
        </CardDescription>
      </CardHeader>
      <CardContent className="flex h-full flex-col justify-between gap-4">
        {event
          ? (
              <>
                <div className="space-y-3">
                  <div>
                    <div className="text-lg font-semibold">{event.eventName}</div>
                    <div className="text-sm text-muted-foreground">{event.subtitle}</div>
                  </div>
                  <div className="rounded-2xl border bg-muted/35 p-4 text-sm text-muted-foreground">
                    <div>{`${dayjs(event.startTime).format('MM/DD HH:mm')} - ${dayjs(event.endTime).format('MM/DD HH:mm')}`}</div>
                    <div className="mt-2">
                      {event.isCheckedIn ? '你已完成签到，可以直接前往会场。' : '活动进行中，签到二维码已经可用。'}
                    </div>
                  </div>
                </div>
                <div className="flex gap-3">
                  <Button variant="outline" asChild>
                    <Link to="/events/$eventId" params={{ eventId: event.eventId }}>
                      查看详情
                    </Link>
                  </Button>
                  {!event.isCheckedIn && (
                    <CheckinQrDialogContainer event={event}>
                      <DialogTrigger asChild>
                        <Button>立即签到</Button>
                      </DialogTrigger>
                    </CheckinQrDialogContainer>
                  )}
                </div>
              </>
            )
          : (
              <Empty className="min-h-[220px] border-dashed">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <CalendarClock className="size-5" />
                  </EmptyMedia>
                  <EmptyTitle>当前没有进行中的活动</EmptyTitle>
                  <EmptyDescription>
                    可以先看看接下来的安排，或者去活动列表继续报名。
                  </EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                  <Button variant="outline" asChild>
                    <Link to="/events">去活动列表</Link>
                  </Button>
                </EmptyContent>
              </Empty>
            )}
      </CardContent>
    </Card>
  );
}
