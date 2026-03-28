import { createFileRoute, Outlet, redirect, useRouterState } from '@tanstack/react-router';
import { Suspense } from 'react';
import { CheckinScannerNavContainer } from '@/components/checkin/checkin-scanner-nav.container';
import { CheckinScannerNavSkeleton } from '@/components/checkin/checkin-scanner-nav.skeleton';
import { AppSidebar } from '@/components/sidebar/app-sidebar.view';
import { NavAdminContainer } from '@/components/sidebar/nav-admin.container';
import { NavUserContainer } from '@/components/sidebar/nav-user.container';
import { NavUserSkeleton } from '@/components/sidebar/nav-user.skeletion';
import { SiteHeader } from '@/components/site-header';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import { getAccessToken, getRefreshToken } from '@/lib/token';
import { navAdmin, navData } from '@/lib/navData';

export const Route = createFileRoute('/_workbenchLayout')({
  beforeLoad: () => {
    const hasToken = getAccessToken() || getRefreshToken();
    if (!hasToken) {
      throw redirect({ to: '/authorize' });
    }
  },
  component: RouteComponent,
});

function RouteComponent() {
  const pathname = useRouterState({ select: state => state.location.pathname });
  const allNavItems = [...navData.navMain, ...navData.navSecondary, ...navAdmin];
  const title
    = allNavItems.find(item =>
      item.url === '/'
        ? pathname === '/'
        : pathname.startsWith(item.url),
    )?.title ?? '工作台';

  return (
    <SidebarProvider
      style={
        {
          '--sidebar-width': 'calc(var(--spacing) * 72)',
          '--header-height': 'calc(var(--spacing) * 12)',
        } as React.CSSProperties
      }
    >
      <AppSidebar
        navData={navData}
        adminNav={(
          <Suspense fallback={null}>
            <NavAdminContainer />
          </Suspense>
        )}
        footerWidget={(
          <Suspense fallback={<NavUserSkeleton />}>
            <NavUserContainer />
          </Suspense>
        )}
        secondaryNavExtra={(
          <Suspense fallback={<CheckinScannerNavSkeleton />}>
            <CheckinScannerNavContainer />
          </Suspense>
        )}
        variant="inset"
      />
      <SidebarInset>
        <SiteHeader title={title} />
        <div className="flex flex-1 flex-col">
          <div className="@container/main flex flex-1 flex-col gap-2">
            <Outlet />
          </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
