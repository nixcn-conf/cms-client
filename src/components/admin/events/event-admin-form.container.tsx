import type { EventFormValues } from './event-admin-form.view';
import { useNavigate } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { toast } from 'sonner';
import { useAdminAgendaList } from '@/hooks/data/useAdminAgendaList';
import { useAdminEventDetail } from '@/hooks/data/useAdminEventDetail';
import { useCreateEvent, useCreateGuide, useUpdateEvent } from '@/hooks/data/useAdminEventMutations';
import { useAttendanceGuide } from '@/hooks/data/useAttendanceGuide';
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
  const isEditMode = mode === 'edit';

  // Fetch event detail (edit mode only)
  const { data: eventData, isPending: isEventPending } = useAdminEventDetail(eventId ?? '', isEditMode);

  // Fetch agenda list for pre-flight validation (edit mode only)
  const { data: agendaData } = useAdminAgendaList(eventId ?? '', isEditMode);

  // Fetch attendance guide (edit mode only)
  const { data: guideData, isPending: isGuidePending } = useAttendanceGuide(eventId ?? '', isEditMode);

  const queryClient = useQueryClient();
  const { mutateAsync: createEvent } = useCreateEvent();
  const { mutateAsync: updateEvent } = useUpdateEvent();
  const { mutateAsync: createGuide } = useCreateGuide();

  useEffect(() => {
    if (!canManageEvents(permissionLevel)) {
      void navigate({ to: '/' });
    }
  }, [permissionLevel, navigate]);

  if (!canManageEvents(permissionLevel)) {
    return null;
  }

  // In edit mode, wait for event data and guide
  if (mode === 'edit' && (isEventPending || eventData === undefined || isGuidePending)) {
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
  const rawEvent = eventData?.data;

  const defaultValues = rawEvent !== undefined
    ? {
        name: rawEvent.name ?? '',
        subtitle: rawEvent.subtitle ?? '',
        description: base64ToUtf8(rawEvent.description ?? ''),
        thumbnail: rawEvent.thumbnail ?? '',
        start_time: rawEvent.start_time !== undefined ? rawEvent.start_time.slice(0, 16) : '',
        end_time: rawEvent.end_time !== undefined ? rawEvent.end_time.slice(0, 16) : '',
        attendance_guide: guideData?.data?.attendance_guide ? base64ToUtf8(guideData.data.attendance_guide) : '',
        type: (rawEvent.type ?? 'party') as 'official' | 'party',
        enable_kyc: rawEvent.enable_kyc ?? false,
        is_agenda_published: rawEvent.is_agenda_published ?? false,
        quota: rawEvent.quota ?? 0,
        limit: rawEvent.limit ?? 0,
      }
    : undefined;

  function toRFC3339(dt: string): string {
    return dt ? new Date(dt).toISOString() : dt;
  }

  async function handleSubmit(values: EventFormValues) {
    const timeValues = {
      start_time: toRFC3339(values.start_time),
      end_time: toRFC3339(values.end_time),
    };
    if (mode === 'create') {
      const created = await createEvent({ body: { ...values, ...timeValues } }) as unknown as { data?: { event_id?: string } };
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
      await queryClient.invalidateQueries({ queryKey: [{ _id: 'getEventList' }] });
      void navigate({ to: '/admin/events' });
    }
    else {
      const { type: _type, enable_kyc: _enableKyc, ...eventValues } = values;
      await updateEvent({ body: { ...eventValues, ...timeValues, event_id: eventId! } });
      await queryClient.invalidateQueries({ queryKey: [{ _id: 'getEventList' }] });
      void navigate({ to: '/admin/events' });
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
