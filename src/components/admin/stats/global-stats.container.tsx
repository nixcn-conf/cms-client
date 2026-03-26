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
  const { data, isPending, isError } = useGlobalStats();

  useEffect(() => {
    if (!isOfficialAdmin(permissionLevel)) {
      void navigate({ to: '/' });
    }
  }, [permissionLevel, navigate]);

  if (!isOfficialAdmin(permissionLevel)) {
    return null;
  }

  const typedData = (data as unknown as {
    data?: {
      total_users?: number;
      users_per_level?: { permission_level: number; count: number }[];
      event_join_checkin?: { name: string; join_count: number; checkin_count: number }[];
    };
  } | undefined)?.data;

  if (isPending) {
    return <GlobalStatsSkeleton />;
  }

  if (isError || typedData === undefined) {
    return <div className="p-6 text-muted-foreground">统计数据加载失败，请稍后重试。</div>;
  }

  return (
    <GlobalStatsView
      totalUsers={typedData.total_users ?? 0}
      permissionDistribution={(typedData.users_per_level ?? []).map(item => ({ level: item.permission_level, count: item.count }))}
      eventComparison={typedData.event_join_checkin ?? []}
    />
  );
}
