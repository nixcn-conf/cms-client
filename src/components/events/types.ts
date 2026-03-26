import type { ServiceEventEventListResponse } from '@/client';
import { isEmpty } from 'lodash-es';
import PlaceholderImage from '@/assets/event-placeholder.png';
import { base64ToUtf8 } from '@/lib/utils';

export interface EventInfo {
  type: 'official' | 'party';
  eventId: string;
  isJoined: boolean;
  isCheckedIn: boolean;
  requireKyc: boolean;
  coverImage: string;
  eventName: string;
  description: string | null;
  attendanceGuide?: string | null;
  subtitle: string;
  startTime: Date;
  endTime: Date;
  isAgendaPublished: boolean;
}

export function toEventInfo(raw: ServiceEventEventListResponse): EventInfo {
  return {
    type: raw.type as EventInfo['type'],
    eventId: raw.event_id,
    isJoined: raw.is_joined ?? false,
    requireKyc: raw.enable_kyc,
    isCheckedIn: raw.is_checked_in ?? false,
    coverImage: isEmpty(raw.thumbnail) ? PlaceholderImage : raw.thumbnail!,
    eventName: raw.name,
    description: base64ToUtf8(raw.description ?? ''),
    attendanceGuide: null,
    subtitle: raw.subtitle,
    startTime: new Date(raw.start_time),
    endTime: new Date(raw.end_time),
    isAgendaPublished: (raw as unknown as { is_agenda_published?: boolean }).is_agenda_published ?? false,
  };
}
