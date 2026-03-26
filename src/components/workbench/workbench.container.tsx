import { useEvents } from '@/hooks/data/useEvents';
import { useUserInfo } from '@/hooks/data/useUserInfo';
import { isInDateRange } from '@/lib/utils';
import { toEventInfo } from '../events/types';
import { WorkbenchView } from './workbench.view';

export function WorkbenchContainer() {
  const now = new Date();
  const { data: userResponse } = useUserInfo();
  const eventsQuery = useEvents();

  const user = userResponse.data!;
  const nickname = user.nickname?.trim() ?? '';
  const displayName = nickname.length > 0 ? nickname : user.username;
  const allEvents = (eventsQuery.data?.pages ?? [])
    .flatMap(page => page.data?.items ?? [])
    .map(toEventInfo)
    .sort((a, b) => a.startTime.getTime() - b.startTime.getTime());

  const joinedEvents = allEvents.filter(event => event.isJoined);
  const ongoingJoinedEvent = joinedEvents.find(event => isInDateRange(event.startTime, event.endTime));
  const nextJoinedEvents = joinedEvents
    .filter(event => event.endTime.getTime() >= now.getTime())
    .slice(0, 3);

  const profileItems = [
    { label: '昵称', done: Boolean(user.nickname?.trim()) },
    { label: '个性签名', done: Boolean(user.subtitle?.trim()) },
    { label: '头像', done: Boolean(user.avatar?.trim()) },
    { label: '个人简介', done: Boolean(user.bio?.trim()) },
  ];
  const completedProfileItems = profileItems.filter(item => item.done).length;
  const profileCompletion = Math.round((completedProfileItems / profileItems.length) * 100);

  return (
    <WorkbenchView
      data={{
        userId: user.user_id,
        displayName,
        joinedEventsCount: joinedEvents.length,
        ongoingJoinedEvent,
        nextJoinedEvents,
        profileItems,
        profileCompletion,
        isEventsPending: eventsQuery.isPending,
      }}
    />
  );
}
