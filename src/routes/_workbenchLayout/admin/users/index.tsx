import { createFileRoute } from '@tanstack/react-router';
import { Suspense } from 'react';
import { UserAdminListContainer } from '@/components/admin/users/user-admin-list.container';
import { UserAdminListSkeleton } from '@/components/admin/users/user-admin-list.skeleton';

export const Route = createFileRoute('/_workbenchLayout/admin/users/')({
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <Suspense fallback={<UserAdminListSkeleton />}>
      <UserAdminListContainer />
    </Suspense>
  );
}
