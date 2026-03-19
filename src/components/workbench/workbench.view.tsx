import type { WorkbenchViewData } from './workbench.types';
import Snowflake from '@/assets/nixos.svg?react';
import { CurrentEventCardView } from './current-event.card.view';
import { ProfileCompletionCardView } from './profile-completion.card.view';
import { UpcomingEventsCardView } from './upcoming-events.card.view';
import { WelcomeCardView } from './welcome.card.view';

export function WorkbenchView({ data }: { data: WorkbenchViewData }) {
  return (
    <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
      <Snowflake className="absolute bottom-4 right-0 opacity-5 rotate-90 size-180" />
      <div className="*:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card dark:*:data-[slot=card]:bg-card
        grid grid-cols-1 gap-4 px-4 auto-rows-[minmax(175px,auto)] items-stretch
        *:data-[slot=card]:bg-linear-to-t *:data-[slot=card]:shadow-xs lg:px-6 @xl/main:grid-cols-2 @5xl/main:grid-cols-4 z-10"
      >
        <WelcomeCardView
          displayName={data.displayName}
          userId={data.userId}
          joinedEventsCount={data.joinedEventsCount}
        />
        <CurrentEventCardView event={data.ongoingJoinedEvent} />
        <UpcomingEventsCardView
          events={data.nextJoinedEvents}
          isPending={data.isEventsPending}
        />
        <ProfileCompletionCardView
          userId={data.userId}
          items={data.profileItems}
          completion={data.profileCompletion}
        />
      </div>
    </div>
  );
}
