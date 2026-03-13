import type { EventInfo } from '@/components/events/types';

export interface ProfileChecklistItem {
  label: string;
  done: boolean;
}

export interface WorkbenchViewData {
  userId: string;
  displayName: string;
  joinedEventsCount: number;
  ongoingJoinedEvent?: EventInfo;
  nextJoinedEvents: EventInfo[];
  profileItems: ProfileChecklistItem[];
  profileCompletion: number;
  isEventsPending: boolean;
}
