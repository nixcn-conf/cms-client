import { useMutation } from '@tanstack/react-query';
import { client } from '@/client/client.gen';
import {
  deleteEventDeleteMutation,
  patchEventUpdateMutation,
  postEventCreateMutation,
} from '@/client/@tanstack/react-query.gen';

export function useCreateEvent() {
  return useMutation(postEventCreateMutation());
}

export function useUpdateEvent() {
  return useMutation(patchEventUpdateMutation());
}

export function useDeleteEvent() {
  return useMutation(deleteEventDeleteMutation());
}

export function useCreateGuide() {
  return useMutation({
    mutationFn: async ({ body }: { body: { event_id: string; attendance_guide: string } }) => {
      const { data } = await client.post({
        url: '/event/guide',
        body,
        headers: { 'Content-Type': 'application/json' },
        throwOnError: true,
      });
      return data;
    },
  });
}

export function useUpdateGuide() {
  return useMutation({
    mutationFn: async ({ body }: { body: { event_id: string; attendance_guide: string } }) => {
      const { data } = await client.patch({
        url: '/event/guide',
        body,
        headers: { 'Content-Type': 'application/json' },
        throwOnError: true,
      });
      return data;
    },
  });
}
