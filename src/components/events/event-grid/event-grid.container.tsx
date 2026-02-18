import { useMemo } from 'react';
import { useEvents } from '@/hooks/data/useEvents';
import { Button } from '../../ui/button';
import { DialogTrigger } from '../../ui/dialog';
import { EventJoinDialogContainer } from '../event-join.dialog.container';
import { KycDialogContainer } from '../kyc/kyc.dialog.container';
import { toEventInfo } from '../types';
import { EventGridSkeleton } from './event-grid.skeleton';
import { EventGridView } from './event-grid.view';

export function EventGridContainer() {
  const { data, isLoading } = useEvents();

  const events = useMemo(() => {
    return data?.pages.flatMap(page => page.data ?? []).map(toEventInfo) ?? [];
  }, [data]);

  return (
    isLoading
      ? <EventGridSkeleton />
      : (
          <EventGridView
            events={events}
            footer={(eventInfo) => {
              const Container = eventInfo.requireKyc ? KycDialogContainer : EventJoinDialogContainer;

              return (
                <Container event={eventInfo}>
                  {eventInfo.isJoined
                    ? (
                        <Button className="w-full" disabled>
                          已加入
                        </Button>
                      )
                    : (
                        <DialogTrigger asChild>
                          <Button className="w-full">加入活动</Button>
                        </DialogTrigger>
                      )}
                </Container>
              );
            }}
          />
        )
  );
}
