import type React from 'react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';

export interface MyAgendaRow {
  agenda_id: string;
  name: string;
  description: string;
  status: 'pending' | 'approved' | 'rejected';
  start_time: string;
  end_time: string;
}

interface AgendaMyListViewProps {
  agendas: MyAgendaRow[];
  isSubmissionBlocked: boolean;
  renderEditAction: (item: MyAgendaRow) => React.ReactNode;
}

function statusBadge(status: string) {
  const map: Record<string, { variant: 'secondary' | 'default' | 'destructive'; label: string }> = {
    pending: { variant: 'secondary', label: '待审核' },
    approved: { variant: 'default', label: '已通过' },
    rejected: { variant: 'destructive', label: '已驳回' },
  };
  const entry = map[status];
  if (entry === undefined)
    return <Badge variant="secondary">{status}</Badge>;
  return <Badge variant={entry.variant}>{entry.label}</Badge>;
}

function formatTime(iso: string): string {
  if (iso === '')
    return '';
  return new Date(iso).toLocaleString('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function AgendaMyListView({ agendas, isSubmissionBlocked, renderEditAction }: AgendaMyListViewProps) {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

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

  if (agendas.length === 0) {
    return <p className="text-sm text-muted-foreground">暂无议程提交</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      {agendas.map(item => (
        <div key={item.agenda_id} className="rounded-xl border p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <span className="font-medium">{item.name}</span>
                {statusBadge(item.status)}
              </div>
              {item.status === 'approved' && item.start_time !== '' && (
                <span className="text-xs text-muted-foreground">
                  {formatTime(item.start_time)}
                  {' '}
                  –
                  {' '}
                  {formatTime(item.end_time)}
                </span>
              )}
              {item.description !== '' && (
                <p
                  className={`cursor-pointer text-xs text-muted-foreground ${expandedIds.has(item.agenda_id) ? '' : 'line-clamp-2'}`}
                  onClick={() => toggleExpand(item.agenda_id)}
                >
                  {item.description}
                </p>
              )}
            </div>
            {item.status === 'pending' && !isSubmissionBlocked && renderEditAction(item)}
          </div>
        </div>
      ))}
    </div>
  );
}
