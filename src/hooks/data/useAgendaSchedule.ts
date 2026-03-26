import { useQuery } from '@tanstack/react-query';
import { getAgendaScheduleOptions } from '@/client/@tanstack/react-query.gen';

export function useAgendaSchedule(eventId: string) {
  return useQuery(getAgendaScheduleOptions({
    query: { event_id: eventId },
  }));
}
