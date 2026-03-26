import { useMutation } from '@tanstack/react-query';
import {
  patchAgendaReviewMutation,
  patchAgendaScheduleMutation,
  patchAgendaUpdateMutation,
} from '@/client/@tanstack/react-query.gen';

export function useReviewAgenda() {
  return useMutation(patchAgendaReviewMutation());
}

export function useScheduleAgenda() {
  return useMutation(patchAgendaScheduleMutation());
}

export function useAdminEditAgenda() {
  return useMutation(patchAgendaUpdateMutation());
}
