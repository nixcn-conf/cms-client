import type { EventInfo } from '../events/types';
import { useQueryClient } from '@tanstack/react-query';
import { isNil } from 'lodash-es';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { getEventInfoQueryKey, getEventListInfiniteQueryKey } from '@/client/@tanstack/react-query.gen';
import { useCheckinCode } from '@/hooks/data/useCheckinCode';
import { useCheckinStatus } from '@/hooks/data/useCheckinStatus';
import { Dialog } from '../ui/dialog';
import { CheckinQrDialogError } from './checkin-qr.dialog.error';
import { CheckinQrDialogView } from './checkin-qr.dialog.view';

export function CheckinQrDialogContainer({ event, children }: { event: EventInfo; children: React.ReactNode }) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const hasHandledCheckinRef = useRef(false);
  const queryClient = useQueryClient();
  const { data, isLoading, isError } = useCheckinCode(event.eventId, isDialogOpen);
  const { data: checkinStatusData } = useCheckinStatus(event.eventId, isDialogOpen);

  useEffect(() => {
    if (!isDialogOpen) {
      hasHandledCheckinRef.current = false;
      return;
    }

    if (isNil(checkinStatusData?.data?.checkin_at) || hasHandledCheckinRef.current) {
      return;
    }

    hasHandledCheckinRef.current = true;
    void queryClient.invalidateQueries({
      queryKey: getEventInfoQueryKey({
        query: { event_id: event.eventId },
      }),
    });
    void queryClient.invalidateQueries({
      queryKey: getEventListInfiniteQueryKey(),
    });
    toast.success('签到成功');

    const closeDialogTimer = window.setTimeout(() => {
      setIsDialogOpen(false);
    }, 0);

    return () => {
      window.clearTimeout(closeDialogTimer);
    };
  }, [checkinStatusData?.data?.checkin_at, event.eventId, isDialogOpen, queryClient]);

  return (
    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
      {children}
      {isError && (
        <CheckinQrDialogError />
      )}
      {!isError && isDialogOpen && (
        <CheckinQrDialogView
          isLoading={isLoading || isNil(data)}
          checkinCode={isNil(data) ? undefined : String(data.data!.checkin_code)}
        />
      )}
    </Dialog>
  );
}
