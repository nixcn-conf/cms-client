import type { EventInfo } from './types';
import { Suspense } from 'react';
import { Link } from '@tanstack/react-router';
import dayjs from 'dayjs';
import { Calendar, CheckCircle2, ChevronLeft, Clock3, ShieldCheck, Ticket } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { AgendaMyListContainer } from '@/components/agenda/agenda-my-list.container';
import { AgendaMyListSkeleton } from '@/components/agenda/agenda-my-list.skeleton';
import { AgendaScheduleContainer } from '@/components/agenda/agenda-schedule.container';
import { AgendaScheduleSkeleton } from '@/components/agenda/agenda-schedule.skeleton';
import { AgendaSubmitDialogContainer } from '@/components/agenda/agenda-submit.dialog.container';
import { isInDateRange } from '@/lib/utils';
import { CheckinQrDialogContainer } from '../checkin/checkin-qr.dialog.container';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '../ui/card';
import { DialogTrigger } from '../ui/dialog';
import { EventJoinDialogContainer } from './event-join.dialog.container';
import { KycDialogContainer } from './kyc/kyc.dialog.container';

function EventStatusBadges({ event }: { event: EventInfo }) {
  const isOngoing = isInDateRange(event.startTime, event.endTime);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Badge variant={event.type === 'official' ? 'secondary' : 'destructive'}>
        {event.type === 'official' ? 'Official' : 'Party'}
      </Badge>
      {event.requireKyc && (
        <Badge variant="outline">
          <ShieldCheck className="mr-1 size-3.5" />
          需要 KYC
        </Badge>
      )}
      {event.isJoined && (
        <Badge variant="outline">
          <Ticket className="mr-1 size-3.5" />
          已报名
        </Badge>
      )}
      {event.isCheckedIn && (
        <Badge variant="outline">
          <CheckCircle2 className="mr-1 size-3.5" />
          已签到
        </Badge>
      )}
      {!event.isCheckedIn && isOngoing && (
        <Badge variant="outline">进行中</Badge>
      )}
    </div>
  );
}

function EventPrimaryAction({ event }: { event: EventInfo }) {
  if (!event.isJoined) {
    const Container = event.requireKyc ? KycDialogContainer : EventJoinDialogContainer;

    return (
      <Container event={event}>
        <DialogTrigger asChild>
          <Button className="w-full">立即加入</Button>
        </DialogTrigger>
      </Container>
    );
  }

  const isOutOfDateRange = !isInDateRange(event.startTime, event.endTime);
  const canCheckIn = !isOutOfDateRange && !event.isCheckedIn;

  return (
    <CheckinQrDialogContainer event={event}>
      <DialogTrigger asChild>
        <Button className="w-full" disabled={!canCheckIn}>
          {isOutOfDateRange && '未到签到时间'}
          {event.isCheckedIn && '已签到'}
          {canCheckIn && '签到'}
        </Button>
      </DialogTrigger>
    </CheckinQrDialogContainer>
  );
}

export function EventDetailView({
  event,
  isAttendanceGuideLoading = false,
}: {
  event: EventInfo;
  isAttendanceGuideLoading?: boolean;
}) {
  const hasDescription = (event.description?.trim().length ?? 0) > 0;
  const hasAttendanceGuide = (event.attendanceGuide?.trim().length ?? 0) > 0;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-3 py-4 sm:px-4 md:gap-6 md:px-6 md:py-6">
      <div>
        <Button variant="ghost" className="-ml-2 h-9 px-2 sm:-ml-3 sm:px-3" asChild>
          <Link to="/events">
            <ChevronLeft className="size-4" />
            返回活动列表
          </Link>
        </Button>
      </div>

      <div className="overflow-hidden rounded-3xl border bg-card shadow-sm">
        <div className="relative">
          <div className="absolute inset-0 hidden bg-gradient-to-t from-black/55 via-black/10 to-transparent md:block" />
          <img
            src={event.coverImage}
            alt={`${event.eventName} cover`}
            className="aspect-[4/3] w-full object-cover sm:aspect-[16/9] md:aspect-[16/7]"
          />
          <div className="absolute inset-x-0 bottom-0 hidden flex-col gap-3 p-6 text-white md:flex md:p-8">
            <EventStatusBadges event={event} />
            <div className="space-y-2">
              <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">{event.eventName}</h1>
              <p className="max-w-3xl text-sm text-white/85 md:text-base">{event.subtitle}</p>
            </div>
          </div>
        </div>
        <div className="space-y-3 p-4 md:hidden">
          <EventStatusBadges event={event} />
          <div className="space-y-2">
            <h1 className="text-2xl font-semibold tracking-tight">{event.eventName}</h1>
            <p className="text-sm text-muted-foreground">{event.subtitle}</p>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-6">
          <Card className="gap-4">
            <CardHeader className="px-4 md:px-6">
              <CardTitle>活动信息</CardTitle>
              <CardDescription>查看时间、报名与签到状态。</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 px-4 md:grid-cols-2 md:px-6">
              <div className="rounded-2xl border bg-muted/30 p-4">
                <div className="mb-2 flex items-center gap-2 text-sm font-medium">
                  <Calendar className="size-4 text-muted-foreground" />
                  活动时间
                </div>
                <div className="space-y-1 text-sm text-muted-foreground">
                  <div>
                    开始：
                    {dayjs(event.startTime).format('YYYY/MM/DD HH:mm')}
                  </div>
                  <div>
                    结束：
                    {dayjs(event.endTime).format('YYYY/MM/DD HH:mm')}
                  </div>
                </div>
              </div>
              <div className="rounded-2xl border bg-muted/30 p-4">
                <div className="mb-2 flex items-center gap-2 text-sm font-medium">
                  <Clock3 className="size-4 text-muted-foreground" />
                  当前状态
                </div>
                <div className="text-sm text-muted-foreground">
                  {event.isCheckedIn && '已完成签到'}
                  {!event.isCheckedIn && event.isJoined && '已报名，待签到'}
                  {!event.isJoined && '尚未报名'}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="px-4 md:px-6">
              <CardTitle>活动介绍</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 px-4 md:px-6">
              {hasDescription
                ? (
                    <div className="prose prose-sm dark:prose-invert max-w-none break-words text-foreground/90">
                      <ReactMarkdown>{event.description}</ReactMarkdown>
                    </div>
                  )
                : (
                    <p className="text-sm leading-7 text-foreground/90">暂无活动介绍。</p>
                  )}
            </CardContent>
          </Card>

          {event.isJoined && (
            <Card>
              <CardHeader className="px-4 md:px-6">
                <CardTitle>参会指南</CardTitle>
              </CardHeader>
              <CardContent className="px-4 md:px-6">
                {isAttendanceGuideLoading
                  ? (
                      <p className="text-sm leading-7 text-muted-foreground">参会指南加载中...</p>
                    )
                  : hasAttendanceGuide
                    ? (
                        <div className="prose prose-sm dark:prose-invert max-w-none break-words text-foreground/90">
                          <ReactMarkdown>{event.attendanceGuide}</ReactMarkdown>
                        </div>
                      )
                    : (
                        <p className="text-sm leading-7 text-foreground/90">暂无参会指南。</p>
                      )}
              </CardContent>
            </Card>
          )}

          {event.isAgendaPublished && (
            <Card>
              <CardHeader className="px-4 md:px-6">
                <CardTitle>活动日程</CardTitle>
              </CardHeader>
              <CardContent className="px-4 md:px-6">
                <Suspense fallback={<AgendaScheduleSkeleton />}>
                  <AgendaScheduleContainer
                    eventId={event.eventId}
                    isAgendaPublished={event.isAgendaPublished}
                  />
                </Suspense>
              </CardContent>
            </Card>
          )}

          {event.isJoined && (
            <Card>
              <CardHeader className="px-4 md:px-6">
                <CardTitle>我的议程</CardTitle>
              </CardHeader>
              <CardContent className="px-4 md:px-6">
                <Suspense fallback={<AgendaMyListSkeleton />}>
                  <AgendaMyListContainer
                    eventId={event.eventId}
                    eventStartTime={event.startTime.toISOString()}
                    isAgendaPublished={event.isAgendaPublished}
                  />
                </Suspense>
              </CardContent>
            </Card>
          )}
        </div>

        <Card className="order-first h-fit gap-4 lg:order-none lg:sticky lg:top-6">
          <CardHeader className="px-4 md:px-6">
            <CardTitle>参与活动</CardTitle>
            <CardDescription>
              {event.isJoined ? '你已经加入此活动。' : '完成报名后即可参与活动。'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 px-4 md:px-6">
            <div className="rounded-2xl border bg-muted/30 p-4 text-sm text-muted-foreground">
              {event.requireKyc ? '该活动需要先完成 KYC 验证。' : '该活动可直接加入。'}
            </div>
            <div className="rounded-2xl border bg-muted/30 p-4 text-sm text-muted-foreground">
              {event.isCheckedIn && '你已完成签到，可直接查看活动信息。'}
              {!event.isCheckedIn && event.isJoined && '活动开始后可在此生成签到码。'}
              {!event.isJoined && '加入活动后，签到入口会在活动开始时开放。'}
            </div>
          </CardContent>
          <CardFooter className="flex flex-col gap-2 px-4 md:px-6">
            <EventPrimaryAction event={event} />
            {event.isJoined && !event.isAgendaPublished && new Date() < event.startTime && (
              <AgendaSubmitDialogContainer
                eventId={event.eventId}
                eventStartTime={event.startTime.toISOString()}
                isAgendaPublished={event.isAgendaPublished}
                trigger={<Button variant="outline" className="w-full">提交议程</Button>}
              />
            )}
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
