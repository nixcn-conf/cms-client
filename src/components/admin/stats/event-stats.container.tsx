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

  const typedData = (data as unknown as {
    data?: {
      join_count?: number;
      checkin_count?: number;
      checkin_rate?: number;
      kyc_pass_rate?: number;
      agenda_submission_count?: number;
    };
  } | undefined)?.data;

  if (isPending || typedData === undefined) {
    return <EventStatsSkeleton />;
  }

  const checkinRate = typedData.checkin_rate ?? (typedData.join_count !== undefined && typedData.join_count > 0
    ? (typedData.checkin_count ?? 0) / typedData.join_count
    : 0);
  const kycPassRate = typedData.kyc_pass_rate !== undefined
    ? (typedData.kyc_pass_rate > 1 ? typedData.kyc_pass_rate / 100 : typedData.kyc_pass_rate)
    : 0;

  return (
    <EventStatsView
      joinCount={typedData.join_count ?? 0}
      checkinCount={typedData.checkin_count ?? 0}
      checkinRate={checkinRate}
      kycPassRate={kycPassRate}
      agendaCount={typedData.agenda_submission_count ?? 0}
    />
  );
}
