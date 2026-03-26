import { useNavigate } from '@tanstack/react-router';
import { useEffect } from 'react';

import { useGlobalStats } from '@/hooks/data/useGlobalStats';
import { useUserInfo } from '@/hooks/data/useUserInfo';
import { isOfficialAdmin } from '@/lib/permissions';

import { GlobalStatsSkeleton } from './global-stats.skeleton';
import { GlobalStatsView } from './global-stats.view';

export function GlobalStatsContainer() {
  const { data: userData } = useUserInfo();
  const permissionLevel = userData.data?.permission_level ?? 0;
  const navigate = useNavigate();
  const { data, isPending } = useGlobalStats();

  useEffect(() => {
    if (!isOfficialAdmin(permissionLevel)) {
      void navigate({ to: '/' });
    }
  }, [permissionLevel, navigate]);

  if (!isOfficialAdmin(permissionLevel)) {
    return null;
  }

  const typedData = data as unknown as {
    total_users?: number;
    permission_distribution?: { level: number; count: number }[];
    event_comparison?: { name: string; join_count: number; checkin_count: number }[];
  } | undefined;

  if (isPending || typedData === undefined) {
    return <GlobalStatsSkeleton />;
  }

  return (
    <GlobalStatsView
      totalUsers={typedData.total_users ?? 0}
      permissionDistribution={typedData.permission_distribution ?? []}
      eventComparison={typedData.event_comparison ?? []}
    />
  );
}
