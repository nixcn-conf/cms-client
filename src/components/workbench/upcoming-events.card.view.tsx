import type { EventInfo } from '@/components/events/types';
import { Link } from '@tanstack/react-router';
import dayjs from 'dayjs';
import { IdCard, Ticket } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { isInDateRange } from '@/lib/utils';
import { Button } from '../ui/button';

export function UpcomingEventsCardView({
  events,
  isPending,
}: {
  events: EventInfo[];
  isPending: boolean;
}) {
  return (
    <Card className="@xl/main:col-span-2 @5xl/main:col-span-2">
      <CardHeader>
        <CardAction>
          <Badge variant="outline">{`${events.length} 项安排`}</Badge>
        </CardAction>
        <CardTitle>接下来的行程</CardTitle>
        <CardDescription>
          已报名活动会按开始时间排列，方便你提前准备。
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isPending
          ? (
              <div className="text-sm text-muted-foreground">活动信息加载中...</div>
            )
          : events.length > 0
            ? (
                <div className="grid gap-3">
                  {events.map(event => (
                    <Link
                      key={event.eventId}
                      to="/events/$eventId"
                      params={{ eventId: event.eventId }}
                      className="block rounded-2xl border bg-muted/20 p-4 transition-colors hover:bg-muted/40"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="space-y-1">
                          <div className="font-medium">{event.eventName}</div>
                          <div className="text-sm text-muted-foreground">{event.subtitle}</div>
                        </div>
                        <Badge variant={event.isCheckedIn ? 'secondary' : 'outline'}>
                          {event.isCheckedIn ? '已签到' : isInDateRange(event.startTime, event.endTime) ? '进行中' : '待开始'}
                        </Badge>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                        <span>{dayjs(event.startTime).format('MM/DD HH:mm')}</span>
                        <span>至</span>
                        <span>{dayjs(event.endTime).format('MM/DD HH:mm')}</span>
                        {event.requireKyc && (
                          <Badge variant="outline">
                            <IdCard className="size-3.5" />
                            需要 KYC
                          </Badge>
                        )}
                      </div>
                    </Link>
                  ))}
                </div>
              )
            : (
                <Empty className="min-h-[240px] border-dashed">
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <Ticket className="size-5" />
                    </EmptyMedia>
                    <EmptyTitle>你还没有已报名的活动</EmptyTitle>
                    <EmptyDescription>
                      从活动列表里挑几场感兴趣的加入后，这里会显示你的参会安排。
                    </EmptyDescription>
                  </EmptyHeader>
                  <EmptyContent>
                    <Button asChild>
                      <Link to="/events">去报名活动</Link>
                    </Button>
                  </EmptyContent>
                </Empty>
              )}
      </CardContent>
    </Card>
  );
}
