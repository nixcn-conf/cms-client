import { createFileRoute } from '@tanstack/react-router';
import { Suspense } from 'react';
import { GlobalStatsContainer } from '@/components/admin/stats/global-stats.container';
import { GlobalStatsSkeleton } from '@/components/admin/stats/global-stats.skeleton';

export const Route = createFileRoute('/_workbenchLayout/admin/stats/')({
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <Suspense fallback={<GlobalStatsSkeleton />}>
      <GlobalStatsContainer />
    </Suspense>
  );
}
