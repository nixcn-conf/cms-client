import { useMutation } from '@tanstack/react-query';
import { patchUserUpdateByUserIdMutation } from '@/client/@tanstack/react-query.gen';

export function useUpdateUserById() {
  return useMutation({ ...patchUserUpdateByUserIdMutation() });
}
