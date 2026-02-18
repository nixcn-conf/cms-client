import { createFileRoute, Navigate } from '@tanstack/react-router';
import { ProfileError } from '@/components/profile/profile.error';
import { useUserInfo } from '@/hooks/data/useUserInfo';

export const Route = createFileRoute('/_workbenchLayout/profile/')({
  component: RouteComponent,
  errorComponent: () => {
    return <ProfileError reason="获取用户个人资料失败" />;
  },
});

function RouteComponent() {
  const { data } = useUserInfo();
  return (
    <Navigate to="/profile/$userId" params={{ userId: data.data!.user_id! }} />
  );
}
