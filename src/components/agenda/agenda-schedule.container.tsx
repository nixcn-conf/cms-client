import type { ScheduleItem } from './agenda-schedule.view';
import { useAgendaSchedule } from '@/hooks/data/useAgendaSchedule';
import { base64ToUtf8 } from '@/lib/utils';
import { AgendaScheduleSkeleton } from './agenda-schedule.skeleton';
import { AgendaScheduleView } from './agenda-schedule.view';

interface AgendaScheduleContainerProps {
  eventId: string;
  isAgendaPublished: boolean;
}

export function AgendaScheduleContainer({
  eventId,
  isAgendaPublished,
}: AgendaScheduleContainerProps) {
  const { data, isPending } = useAgendaSchedule(eventId);

  if (!isAgendaPublished) {
    return null;
  }

  const typedData = data as unknown as { items?: ScheduleItem[] } | undefined;

  if (isPending || typedData === undefined) {
    return <AgendaScheduleSkeleton />;
  }

  const items: ScheduleItem[] = (typedData.items ?? []).map(i => ({
    ...i,
    description: i.description ? base64ToUtf8(i.description) : '',
  }));

  return <AgendaScheduleView scheduleItems={items} />;
}
