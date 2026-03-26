import { useNavigate } from '@tanstack/react-router';
import { useEffect } from 'react';

import { useEventStats } from '@/hooks/data/useEventStats';
import { useUserInfo } from '@/hooks/data/useUserInfo';
import { canManageEvents } from '@/lib/permissions';

import { EventStatsSkeleton } from './event-stats.skeleton';
import { EventStatsView } from './event-stats.view';

interface EventStatsContainerProps {
  eventId: string;
}

export function EventStatsContainer({ eventId }: EventStatsContainerProps) {
  const { data: userData } = useUserInfo();
  const permissionLevel = userData.data?.permission_level ?? 0;
  const navigate = useNavigate();
  const { data, isPending } = useEventStats(eventId);

  useEffect(() => {
    if (!canManageEvents(permissionLevel)) {
      void navigate({ to: '/' });
    }
  }, [permissionLevel, navigate]);

  if (!canManageEvents(permissionLevel)) {
    return null;
  }

  const typedData = data as unknown as {
    join_count?: number;
    checkin_count?: number;
    checkin_rate?: number;
    kyc_pass_rate?: number;
    agenda_count?: number;
  } | undefined;

  if (isPending || typedData === undefined) {
    return <EventStatsSkeleton />;
  }

  return (
    <EventStatsView
      joinCount={typedData.join_count ?? 0}
      checkinCount={typedData.checkin_count ?? 0}
      checkinRate={typedData.checkin_rate ?? 0}
      kycPassRate={typedData.kyc_pass_rate ?? 0}
      agendaCount={typedData.agenda_count ?? 0}
    />
  );
}
