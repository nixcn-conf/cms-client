import type React from 'react';
import { toast } from 'sonner';
import { useAgendaMyList } from '@/hooks/data/useAgendaMyList';
import { useEditAgenda, useSubmitAgenda } from '@/hooks/data/useAgendaSubmit';
import { utf8ToBase64 } from '@/lib/utils';
import { AgendaSubmitDialogView } from './agenda-submit.dialog.view';

interface AgendaSubmitDialogContainerProps {
  eventId: string;
  agendaId?: string;
  defaultValues?: { name: string; description: string };
  eventStartTime: string;
  isAgendaPublished: boolean;
  trigger: React.ReactNode;
}

export function AgendaSubmitDialogContainer({
  eventId,
  agendaId,
  defaultValues,
  eventStartTime,
  isAgendaPublished,
  trigger,
}: AgendaSubmitDialogContainerProps) {
  const mode = agendaId !== undefined ? 'edit' : 'create';
  const submitMutation = useSubmitAgenda();
  const editMutation = useEditAgenda();
  const { data: myListData } = useAgendaMyList(eventId);

  const typedMyList = myListData as unknown as { agendas?: { status: string }[] } | undefined;
  const pendingCount = (typedMyList?.agendas ?? []).filter(a => a.status === 'pending').length;

  const isDeadlinePassed = new Date().toISOString() >= eventStartTime;
  const isAtLimit = mode === 'create' && pendingCount >= 5;

  const isBlocked = isDeadlinePassed || isAgendaPublished || isAtLimit;

  let blockReason: string | undefined;
  if (isAgendaPublished) {
    blockReason = '议程已发布，无法再提交';
  }
  else if (isDeadlinePassed) {
    blockReason = '活动已开始，无法再提交议程';
  }
  else if (isAtLimit) {
    blockReason = '您已提交 5 个待审核议程';
  }

  async function handleSubmit(values: { name: string; description: string }) {
    const body = {
      name: values.name,
      description: utf8ToBase64(values.description),
    };
    try {
      if (mode === 'edit' && agendaId !== undefined) {
        await editMutation.mutateAsync({ body: { ...body, agenda_id: agendaId } });
      }
      else {
        await submitMutation.mutateAsync({ body: { ...body, event_id: eventId } });
      }
      toast.success(mode === 'edit' ? '议程已更新' : '议程已提交');
    }
    catch {
      toast.error('提交失败');
    }
  }

  return (
    <AgendaSubmitDialogView
      mode={mode}
      defaultValues={defaultValues}
      isBlocked={isBlocked}
      blockReason={blockReason}
      onSubmit={handleSubmit}
      trigger={trigger}
    />
  );
}
