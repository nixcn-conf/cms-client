import type { RawError } from '@/lib/types';
import { TriangleAlert } from 'lucide-react';
import { isRawError } from '@/lib/types';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from './ui/empty';

export function GlobalError({ error }: { error: Error | RawError }) {
  return (
    <Empty className="h-screen w-full">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <TriangleAlert />
        </EmptyMedia>
        <EmptyTitle>出错了</EmptyTitle>
        <EmptyDescription>{isRawError(error) ? error.error_id : error.message}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
