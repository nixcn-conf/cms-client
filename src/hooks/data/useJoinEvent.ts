import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getEventInfoQueryKey,
  getEventJoinedInfiniteQueryKey,
  getEventListInfiniteQueryKey,
  postEventJoinMutation,
} from '@/client/@tanstack/react-query.gen';
import { getAttendanceGuideQueryKey } from './useAttendanceGuide';

export async function invalidateJoinEventQueries(queryClient: ReturnType<typeof useQueryClient>, eventId: string) {
  await Promise.all([
    queryClient.invalidateQueries({
      queryKey: getEventListInfiniteQueryKey(),
    }),
    queryClient.invalidateQueries({
      queryKey: getEventJoinedInfiniteQueryKey(),
    }),
    queryClient.invalidateQueries({
      queryKey: getEventInfoQueryKey({
        query: { event_id: eventId },
      }),
    }),
    queryClient.invalidateQueries({
      queryKey: getAttendanceGuideQueryKey(eventId),
    }),
  ]);
}

export function useJoinEvent({ invalidateOnSuccess = true }: { invalidateOnSuccess?: boolean } = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    ...postEventJoinMutation(),
    onSuccess: async (_data, variables) => {
      if (!invalidateOnSuccess) {
        return;
      }

      await invalidateJoinEventQueries(queryClient, variables.body.event_id!);
    },
  });
}
