import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect } from 'react';
import z from 'zod';
import { useAuthToken } from '@/hooks/data/useAuthToken';
import { Spinner } from '@/components/ui/spinner';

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
  const { mutate } = useAuthToken();

  useEffect(() => {
    const controller = new AbortController();
    mutate(
      { body: { code }, signal: controller.signal },
      { onSuccess: () => void navigate({ to: '/' }) },
    );

    return () => {
      controller.abort();
    };
  }, [code, mutate, navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center">
      <Spinner className="size-8" />
    </div>
  );
}
