import type { DataEventIndexDoc } from '@/client';
import PlaceholderImage from '@/assets/event-placeholder.png';

export interface EventInfo {
  type: 'official' | 'party';
  eventId: string;
  isJoined: boolean;
  isCheckedIn: boolean;
  requireKyc: boolean;
  coverImage: string;
  eventName: string;
  description: string;
  startTime: Date;
  endTime: Date;
}

export function toEventInfo(raw: DataEventIndexDoc): EventInfo {
  return {
    type: raw.type! as EventInfo['type'],
    eventId: raw.event_id!,
    isJoined: raw.is_joined!,
    requireKyc: raw.enable_kyc!,
    isCheckedIn: raw.is_checked_in ?? false,
    coverImage: raw.thumbnail! || PlaceholderImage,
    eventName: raw.name!,
    description: raw.description!,
    startTime: new Date(raw.start_time!),
    endTime: new Date(raw.end_time!),
  };
}
