import { useMutation } from '@tanstack/react-query';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import {
  useEffect,
} from 'react';
import z from 'zod';
import { postAuthTokenMutation } from '@/client/@tanstack/react-query.gen';
import { Spinner } from '@/components/ui/spinner';
import { setAccessToken, setRefreshToken } from '@/lib/token';

const tokenCodeSchema = z.object({
  code: z.string().nonempty(),
});

export const Route = createFileRoute('/token')({
  component: RouteComponent,
  validateSearch: tokenCodeSchema,
});

function RouteComponent() {
  const { code } = Route.useSearch();
  const navigate = useNavigate();

  const { mutate } = useMutation({
    ...postAuthTokenMutation(),
    onSuccess: (data) => {
      setAccessToken(data.data!.access_token!);
      setRefreshToken(data.data!.refresh_token!);
      void navigate({ to: '/' });
    },
    throwOnError: true,
  });

  useEffect(() => {
    const controller = new AbortController();
    mutate({
      body: { code },
      signal: controller.signal,
    });

    return () => {
      controller.abort();
    };
  }, [code, mutate]);

  return (
    <div className="flex min-h-screen items-center justify-center">
      <Spinner className="size-8" />
    </div>
  );
}
