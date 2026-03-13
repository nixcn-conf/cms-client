import { useQuery } from '@tanstack/react-query';
import {
  getEventGuideOptions,
  getEventGuideQueryKey,
} from '@/client/@tanstack/react-query.gen';

export function getAttendanceGuideQueryKey(eventId: string) {
  return getEventGuideQueryKey({
    query: { event_id: eventId },
  });
}

export function useAttendanceGuide(eventId: string, enabled: boolean) {
  return useQuery({
    ...getEventGuideOptions({
      query: { event_id: eventId },
    }),
    enabled,
    staleTime: 10 * 60 * 1000,
  });
}
