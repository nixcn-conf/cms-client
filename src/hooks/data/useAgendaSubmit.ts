import { useMutation } from '@tanstack/react-query';
import {
  patchAgendaUpdateMutation,
  postAgendaSubmitMutation,
} from '@/client/@tanstack/react-query.gen';

export function useSubmitAgenda() {
  return useMutation(postAgendaSubmitMutation());
}

export function useEditAgenda() {
  return useMutation(patchAgendaUpdateMutation());
}
