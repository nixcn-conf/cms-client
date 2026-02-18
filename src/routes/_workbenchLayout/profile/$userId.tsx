import type { RawError } from '@/lib/types';
import { createFileRoute } from '@tanstack/react-router';
import { Suspense } from 'react';
import { ProfileContainer } from '@/components/profile/profile.container';
import { ProfileError } from '@/components/profile/profile.error';
import { ProfileSkeleton } from '@/components/profile/profile.skeleton';

export const Route = createFileRoute('/_workbenchLayout/profile/$userId')({
  component: RouteComponent,
  errorComponent: ({ error }) => {
    if ((error as unknown as RawError).code === 403)
      return <ProfileError reason="用户个人资料未公开" />;
    else return <ProfileError reason="获取用户个人资料失败" />;
  },
});

function RouteComponent() {
  const { userId } = Route.useParams();
  return (
    <div className="flex h-full flex-col gap-6 px-4 py-6">
      <Suspense fallback={<ProfileSkeleton />}>
        <ProfileContainer userId={userId} />
      </Suspense>
    </div>
  );
}
