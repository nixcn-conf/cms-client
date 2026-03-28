import type { RawError } from '@/lib/types';
import { TriangleAlert } from 'lucide-react';
import { getErrorMessage } from '@/lib/exception.gen';
import { isRawError } from '@/lib/types';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from './ui/empty';

export function GlobalError({ error }: { error: Error | RawError }) {
  const description = isRawError(error)
    ? (getErrorMessage(error.error_id) ?? error.error_id)
    : error.message;

  return (
    <Empty className="h-screen w-full">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <TriangleAlert />
        </EmptyMedia>
        <EmptyTitle>出错了</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
