import { useState } from 'react';
import Markdown from 'react-markdown';

export interface ScheduleItem {
  agenda_id: string;
  name: string;
  description: string;
  start_time: string;
  end_time: string;
  submitter_username: string;
}

interface AgendaScheduleViewProps {
  scheduleItems: ScheduleItem[];
}

function formatTimeRange(start: string, end: string): string {
  const fmt = (iso: string) => new Date(iso).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  return `${fmt(start)} – ${fmt(end)}`;
}

export function AgendaScheduleView({ scheduleItems }: AgendaScheduleViewProps) {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  const sorted = [...scheduleItems].sort((a, b) =>
    new Date(a.start_time).getTime() - new Date(b.start_time).getTime(),
  );

  function toggleExpand(id: string) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      }
      else {
        next.add(id);
      }
      return next;
    });
  }

  if (sorted.length === 0) {
    return <p className="text-sm text-muted-foreground">暂无日程安排</p>;
  }

  return (
    <div className="flex flex-col divide-y">
      {sorted.map(item => (
        <div
          key={item.agenda_id}
          className="cursor-pointer py-3"
          onClick={() => toggleExpand(item.agenda_id)}
        >
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-medium">{item.name}</span>
            <span className="shrink-0 text-xs text-muted-foreground">{formatTimeRange(item.start_time, item.end_time)}</span>
          </div>
          <div className="text-xs text-muted-foreground">{item.submitter_username}</div>
          {expandedIds.has(item.agenda_id) && item.description !== '' && (
            <div className="prose prose-sm dark:prose-invert mt-2 max-w-none text-sm">
              <Markdown>{item.description}</Markdown>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
