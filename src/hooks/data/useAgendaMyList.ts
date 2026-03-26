import { useQuery } from '@tanstack/react-query';
import { getAgendaMyListOptions } from '@/client/@tanstack/react-query.gen';

export function useAgendaMyList(eventId: string) {
  return useQuery(getAgendaMyListOptions({
    query: { event_id: eventId },
  }));
}
