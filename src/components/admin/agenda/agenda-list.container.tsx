import type { AgendaRow } from './agenda-list.view';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useEffect } from 'react';
import { toast } from 'sonner';
import { getAgendaListQueryKey } from '@/client/@tanstack/react-query.gen';
import { useAdminEventDetail } from '@/hooks/data/useAdminEventDetail';
import { useAdminAgendaList } from '@/hooks/data/useAdminAgendaList';
import {
  useAdminEditAgenda,
  useReviewAgenda,
  useScheduleAgenda,
} from '@/hooks/data/useAdminAgendaMutations';
import { useUserInfo } from '@/hooks/data/useUserInfo';
import { canManageEvents } from '@/lib/permissions';
import { base64ToUtf8, utf8ToBase64 } from '@/lib/utils';
import { AgendaListSkeleton } from './agenda-list.skeleton';
import { AgendaListView } from './agenda-list.view';

interface AgendaListContainerProps {
  eventId: string;
}

export function AgendaListContainer({ eventId }: AgendaListContainerProps) {
  const { data: userData } = useUserInfo();
  const permissionLevel = userData.data?.permission_level ?? 0;
  const navigate = useNavigate();

  const queryClient = useQueryClient();

  const { data, isPending } = useAdminAgendaList(eventId, true);
  const { data: eventData, isPending: isEventPending } = useAdminEventDetail(eventId, true);

  const reviewMutation = useReviewAgenda();
  const scheduleMutation = useScheduleAgenda();
  const editMutation = useAdminEditAgenda();

  useEffect(() => {
    if (!canManageEvents(permissionLevel)) {
      void navigate({ to: '/' });
    }
  }, [permissionLevel, navigate]);

  async function handleApprove(agendaId: string) {
    try {
      await reviewMutation.mutateAsync({ body: { agenda_id: agendaId, event_id: eventId, status: 'approved' } });
      await queryClient.invalidateQueries({ queryKey: getAgendaListQueryKey({ query: { event_id: eventId } }) });
      toast.success('已通过');
    }
    catch {
      toast.error('操作失败');
    }
  }

  async function handleReject(agendaId: string) {
    try {
      await reviewMutation.mutateAsync({ body: { agenda_id: agendaId, event_id: eventId, status: 'rejected' } });
      await queryClient.invalidateQueries({ queryKey: getAgendaListQueryKey({ query: { event_id: eventId } }) });
      toast.success('已驳回');
    }
    catch {
      toast.error('操作失败');
    }
  }

  async function handleSchedule(agendaId: string, startTime: string, endTime: string) {
    try {
      await scheduleMutation.mutateAsync({ body: { agenda_id: agendaId, start_time: startTime, end_time: endTime } });
      await queryClient.invalidateQueries({ queryKey: getAgendaListQueryKey({ query: { event_id: eventId } }) });
      toast.success('排期已保存');
    }
    catch {
      toast.error('保存失败');
    }
  }

  async function handleEdit(agendaId: string, name: string, description: string) {
    try {
      await editMutation.mutateAsync({ body: { agenda_id: agendaId, name, description: utf8ToBase64(description) } });
      await queryClient.invalidateQueries({ queryKey: getAgendaListQueryKey({ query: { event_id: eventId } }) });
      toast.success('已保存');
    }
    catch {
      toast.error('保存失败');
    }
  }

  if (!canManageEvents(permissionLevel)) {
    return null;
  }

  if (isPending || isEventPending) {
    return <AgendaListSkeleton />;
  }

  const rawAgendas = (data?.data ?? []) as unknown as AgendaRow[];
  const agendas: AgendaRow[] = rawAgendas.map(a => ({
    ...a,
    description: a.description ? base64ToUtf8(a.description) : '',
  }));

  const eventInfo = eventData?.data as unknown as {
    is_agenda_published?: boolean;
    start_time?: string;
    end_time?: string;
  } | undefined;

  return (
    <AgendaListView
      agendas={agendas}
      isPublished={eventInfo?.is_agenda_published ?? false}
      eventStartTime={eventInfo?.start_time ?? ''}
      eventEndTime={eventInfo?.end_time ?? ''}
      onApprove={agendaId => void handleApprove(agendaId)}
      onReject={agendaId => void handleReject(agendaId)}
      onSchedule={(agendaId, start, end) => void handleSchedule(agendaId, start, end)}
      onEdit={(agendaId, name, desc) => void handleEdit(agendaId, name, desc)}
    />
  );
}
