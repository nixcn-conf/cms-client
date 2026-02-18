import { useQuery } from '@tanstack/react-query';
import { getEventCheckinOptions } from '@/client/@tanstack/react-query.gen';

export function useCheckinCode(eventId: string, enabled: boolean) {
  return useQuery({
    ...getEventCheckinOptions({ query: { event_id: eventId } }),
    enabled,
  });
}
