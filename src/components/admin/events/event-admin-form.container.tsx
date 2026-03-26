import type { EventFormValues } from './event-admin-form.view';
import { useNavigate } from '@tanstack/react-router';
import { useEffect } from 'react';
import { toast } from 'sonner';
import { useAdminAgendaList } from '@/hooks/data/useAdminAgendaList';
import { useAdminEventDetail } from '@/hooks/data/useAdminEventDetail';
import { useCreateEvent, useCreateGuide, useUpdateEvent, useUpdateGuide } from '@/hooks/data/useAdminEventMutations';
import { useUserInfo } from '@/hooks/data/useUserInfo';
import { canManageEvents } from '@/lib/permissions';
import { base64ToUtf8 } from '@/lib/utils';
import { EventAdminFormSkeleton } from './event-admin-form.skeleton';
import { EventAdminFormView } from './event-admin-form.view';

interface EventAdminFormContainerProps {
  eventId?: string;
}

export function EventAdminFormContainer({ eventId }: EventAdminFormContainerProps) {
  const { data: userData } = useUserInfo();
  const permissionLevel = userData.data?.permission_level ?? 0;
  const navigate = useNavigate();

  const mode = eventId !== undefined ? 'edit' : 'create';

  // Fetch event detail (edit mode); placeholder returns undefined
  const { data: eventData, isPending: isEventPending } = useAdminEventDetail(eventId ?? '');

  // Fetch agenda list for pre-flight validation (edit mode)
  const { data: agendaData } = useAdminAgendaList(eventId ?? '');

  const { mutateAsync: createEvent } = useCreateEvent();
  const { mutateAsync: updateEvent } = useUpdateEvent();
  const { mutateAsync: createGuide } = useCreateGuide();
  const { mutateAsync: updateGuide } = useUpdateGuide();

  useEffect(() => {
    if (!canManageEvents(permissionLevel)) {
      void navigate({ to: '/' });
    }
  }, [permissionLevel, navigate]);

  if (!canManageEvents(permissionLevel)) {
    return null;
  }

  // In edit mode, wait for event data
  if (mode === 'edit' && (isEventPending || eventData === undefined)) {
    return <EventAdminFormSkeleton />;
  }

  // Derive pre-flight validation state from agenda data
  const agendas = (agendaData as { agendas?: { status: string; start_time?: string; end_time?: string }[] } | undefined)?.agendas ?? [];
  const pendingCount = agendas.filter(a => a.status === 'pending').length;
  const unscheduledCount = agendas.filter(
    a => a.status === 'approved' && (a.start_time === undefined || a.start_time === '' || a.end_time === undefined || a.end_time === ''),
  ).length;
  const isAgendaPublishBlocked = mode === 'edit'
    ? { pendingCount, unscheduledCount }
    : null;

  // Map raw API data to form default values (decode base64 fields)
  const rawEvent = eventData as {
    name?: string;
    subtitle?: string;
    description?: string;
    thumbnail?: string;
    start_time?: string;
    end_time?: string;
    attendance_guide?: string;
    type?: 'official' | 'party';
    enable_kyc?: boolean;
    is_agenda_published?: boolean;
  } | undefined;

  const defaultValues = rawEvent !== undefined
    ? {
        name: rawEvent.name ?? '',
        subtitle: rawEvent.subtitle ?? '',
        description: base64ToUtf8(rawEvent.description ?? ''),
        thumbnail: rawEvent.thumbnail ?? '',
        start_time: rawEvent.start_time !== undefined ? rawEvent.start_time.slice(0, 16) : '',
        end_time: rawEvent.end_time !== undefined ? rawEvent.end_time.slice(0, 16) : '',
        attendance_guide: base64ToUtf8(rawEvent.attendance_guide ?? ''),
        type: rawEvent.type ?? 'party',
        enable_kyc: rawEvent.enable_kyc ?? false,
        is_agenda_published: rawEvent.is_agenda_published ?? false,
      }
    : undefined;

  async function handleSubmit(values: EventFormValues) {
    if (mode === 'create') {
      const created = await createEvent({ body: values }) as unknown as { data?: { event_id?: string } };
      const newEventId = created?.data?.event_id;
      if (newEventId === undefined || newEventId === '') {
        throw new Error('创建失败：未获取到活动 ID');
      }
      try {
        await createGuide({ body: { event_id: newEventId, attendance_guide: values.attendance_guide } });
      }
      catch {
        toast('参会指南保存失败，活动已创建', { description: '请在编辑页面重新保存参会指南' });
      }
      void navigate({ to: '/admin/events/$eventId', params: { eventId: newEventId } });
    }
    else {
      // parallel update: event + guide
      const results = await Promise.allSettled([
        updateEvent({ body: { ...values, event_id: eventId } }),
        updateGuide({ body: { event_id: eventId, attendance_guide: values.attendance_guide } }),
      ]);
      results.forEach((result) => {
        if (result.status === 'rejected') {
          toast.error('部分更新失败，请重试');
        }
      });
    }
  }

  return (
    <EventAdminFormView
      mode={mode}
      permissionLevel={permissionLevel}
      defaultValues={defaultValues}
      isAgendaPublishBlocked={isAgendaPublishBlocked}
      onSubmit={handleSubmit}
    />
  );
}
