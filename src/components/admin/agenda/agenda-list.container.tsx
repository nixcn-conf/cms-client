import type { AgendaRow } from './agenda-list.view';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useEffect } from 'react';
import { toast } from 'sonner';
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
      await reviewMutation.mutateAsync({ body: { agenda_id: agendaId, status: 'approved' } });
      await queryClient.invalidateQueries({ queryKey: ['admin-agenda', eventId] });
      toast.success('已通过');
    }
    catch {
      toast.error('操作失败');
    }
  }

  async function handleReject(agendaId: string) {
    try {
      await reviewMutation.mutateAsync({ body: { agenda_id: agendaId, status: 'rejected' } });
      await queryClient.invalidateQueries({ queryKey: ['admin-agenda', eventId] });
      toast.success('已驳回');
    }
    catch {
      toast.error('操作失败');
    }
  }

  async function handleSchedule(agendaId: string, startTime: string, endTime: string) {
    try {
      await scheduleMutation.mutateAsync({ body: { agenda_id: agendaId, start_time: startTime, end_time: endTime } });
      await queryClient.invalidateQueries({ queryKey: ['admin-agenda', eventId] });
      toast.success('排期已保存');
    }
    catch {
      toast.error('保存失败');
    }
  }

  async function handleEdit(agendaId: string, name: string, description: string) {
    try {
      await editMutation.mutateAsync({ body: { agenda_id: agendaId, name, description: utf8ToBase64(description) } });
      await queryClient.invalidateQueries({ queryKey: ['admin-agenda', eventId] });
      toast.success('已保存');
    }
    catch {
      toast.error('保存失败');
    }
  }

  if (!canManageEvents(permissionLevel)) {
    return null;
  }

  const typedData = data as unknown as {
    agendas?: AgendaRow[];
    is_published?: boolean;
    event_start_time?: string;
    event_end_time?: string;
  } | undefined;

  if (isPending || typedData === undefined) {
    return <AgendaListSkeleton />;
  }

  const agendas: AgendaRow[] = (typedData.agendas ?? []).map(a => ({
    ...a,
    description: a.description ? base64ToUtf8(a.description) : '',
  }));

  return (
    <AgendaListView
      agendas={agendas}
      isPublished={typedData.is_published ?? false}
      eventStartTime={typedData.event_start_time ?? ''}
      eventEndTime={typedData.event_end_time ?? ''}
      onApprove={agendaId => void handleApprove(agendaId)}
      onReject={agendaId => void handleReject(agendaId)}
      onSchedule={(agendaId, start, end) => void handleSchedule(agendaId, start, end)}
      onEdit={(agendaId, name, desc) => void handleEdit(agendaId, name, desc)}
    />
  );
}
