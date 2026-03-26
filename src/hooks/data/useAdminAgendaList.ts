import { useQuery } from '@tanstack/react-query';
import { getAgendaListOptions } from '@/client/@tanstack/react-query.gen';

export function useAdminAgendaList(eventId: string) {
  return useQuery(getAgendaListOptions({
    query: { event_id: eventId },
  }));
}
