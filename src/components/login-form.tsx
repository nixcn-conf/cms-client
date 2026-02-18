import type { TurnstileInstance } from '@marsidev/react-turnstile';
import type { AuthorizeSearchParams } from '@/routes/authorize';
import { Turnstile } from '@marsidev/react-turnstile';
import { useForm } from '@tanstack/react-form';
import { useNavigate } from '@tanstack/react-router';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import z from 'zod';
import NixOSLogo from '@/assets/nixos.svg?react';
import { Button } from '@/components/ui/button';
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useGetMagicLink } from '@/hooks/data/useGetMagicLink';
import { cn } from '@/lib/utils';
import { Spinner } from './ui/spinner';

export function LoginForm({
  oauthParams,
  className,
  ...props
}: React.ComponentProps<'div'> & {
  oauthParams: AuthorizeSearchParams;
}) {
  const turnstileRef = useRef<TurnstileInstance>(null);
  const [token, setToken] = useState<string | null>(import.meta.env.DEV ? 'turnstile_token' : null);
  const { mutateAsync, isPending } = useGetMagicLink();
  const navigate = useNavigate();

  const form = useForm({
    defaultValues: {
      email: '',
    },
    validators: {
      onSubmit: z.object({
        email: z.string().email('请输入有效的邮箱地址'),
      }),
    },
    onSubmit: async ({ value }) => {
      try {
        await mutateAsync({ body: { email: value.email, turnstile_token: token!, ...oauthParams } });
        await navigate({ to: '/magicLinkSent', search: { email: value.email } });
      }
      catch (error) {
        console.error(error);
        toast.error('请求登录链接失败');
        turnstileRef.current?.reset();
      }
    },
  });

  const isLoading = isPending || token === null;
  return (
    <div className={cn('flex flex-col gap-6', className)} {...props}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          void form.handleSubmit();
        }}
      >
        <FieldGroup>
          <div className="flex flex-col items-center gap-2 text-center">
            <div className="flex size-8 items-center justify-center rounded-md">
              <NixOSLogo className="size-6" />
            </div>
            <span className="sr-only">Nix CN CMS</span>
            <h1 className="text-xl font-bold">欢迎来到 Nix CN CMS</h1>
          </div>
          <form.Field name="email">
            {field => (
              <Field>
                <FieldLabel htmlFor="email">参会登记Email</FieldLabel>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  placeholder="edolstra@gmail.com"
                  required
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={e => field.handleChange(e.target.value)}
                />
                <FieldError errors={field.state.meta.errors} />
              </Field>
            )}
          </form.Field>
          <Field>
            <Button type="submit" disabled={isLoading}>
              {isLoading && <Spinner />}
              {token === null ? '等待 Turnstile' : isPending ? '发送中...' : '发送登录链接'}
            </Button>
          </Field>
        </FieldGroup>
      </form>
      <Turnstile
        ref={turnstileRef}
        siteKey="0x4AAAAAACI5pu-lNWFc6Wu1"
        options={{
          refreshExpired: 'auto',
        }}
        onSuccess={(token) => {
          setToken(token);
        }}
      />
    </div>
  );
}
