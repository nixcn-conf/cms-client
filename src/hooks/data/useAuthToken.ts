import { useMutation } from '@tanstack/react-query';
import { postAuthTokenMutation } from '@/client/@tanstack/react-query.gen';
import { setAccessToken, setRefreshToken } from '@/lib/token';

export function useAuthToken() {
  return useMutation({
    ...postAuthTokenMutation(),
    onSuccess: (data) => {
      setAccessToken(data.data!.access_token);
      setRefreshToken(data.data!.refresh_token);
    },
    throwOnError: true,
  });
}
