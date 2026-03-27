import { useAttendanceGuide } from '@/hooks/data/useAttendanceGuide';
import { useEventInfo } from '@/hooks/data/useEventInfo';
import { base64ToUtf8 } from '@/lib/utils';
import { EventDetailView } from './event-detail.view';
import { toEventInfo } from './types';

export function EventDetailContainer({ eventId }: { eventId: string }) {
  const { data } = useEventInfo(eventId);
  const event = toEventInfo(data.data!);
  const { data: attendanceGuideData, isLoading: isAttendanceGuideLoading } = useAttendanceGuide(eventId, event.isJoined);

  return (
    <EventDetailView
      event={{
        ...event,
        attendanceGuide: attendanceGuideData?.data?.attendance_guide ? base64ToUtf8(attendanceGuideData.data.attendance_guide) : null,
      }}
      isAttendanceGuideLoading={event.isJoined && isAttendanceGuideLoading}
    />
  );
}
