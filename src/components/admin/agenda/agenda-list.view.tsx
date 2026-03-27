import React, { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';

export interface AgendaRow {
  agenda_id: string;
  attendance_id: string;
  name: string;
  description: string;
  status: 'pending' | 'approved' | 'rejected';
  start_time: string;
  end_time: string;
  user_profile?: {
    nickname?: string;
    username?: string;
    user_id?: string;
  };
}

interface AgendaListViewProps {
  agendas: AgendaRow[];
  isPublished: boolean;
  eventStartTime: string;
  eventEndTime: string;
  onApprove: (agendaId: string) => void;
  onReject: (agendaId: string) => void;
  onSchedule: (agendaId: string, startTime: string, endTime: string) => void;
  onEdit: (agendaId: string, name: string, description: string) => void;
}

function statusBadge(status: 'pending' | 'approved' | 'rejected') {
  if (status === 'approved')
    return <Badge variant="default">已通过</Badge>;
  if (status === 'rejected')
    return <Badge variant="destructive">已驳回</Badge>;
  return <Badge variant="secondary">待审核</Badge>;
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
}

function hasOverlap(
  agendas: AgendaRow[],
  excludeId: string,
  start: string,
  end: string,
): AgendaRow | undefined {
  return agendas.find((a) => {
    if (a.agenda_id === excludeId)
      return false;
    if (a.status !== 'approved' || a.start_time === '' || a.end_time === '')
      return false;
    return new Date(start).getTime() < new Date(a.end_time).getTime() && new Date(end).getTime() > new Date(a.start_time).getTime();
  });
}

function validateSchedule(
  start: string,
  end: string,
  eventStart: string,
  eventEnd: string,
  agendas: AgendaRow[],
  agendaId: string,
): string {
  if (!start || !end)
    return '请填写开始和结束时间';
  if (new Date(end).getTime() <= new Date(start).getTime())
    return '结束时间必须晚于开始时间';
  if (new Date(start).getTime() < new Date(eventStart).getTime() || new Date(end).getTime() > new Date(eventEnd).getTime())
    return '时间必须在活动范围内';
  const conflict = hasOverlap(agendas, agendaId, start, end);
  if (conflict !== undefined) {
    const s = new Date(conflict.start_time).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
    const e = new Date(conflict.end_time).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
    return `与「${conflict.name}」时间冲突 (${s}–${e})`;
  }
  return '';
}

function toDatetimeLocalValue(isoString: string): string {
  if (!isoString)
    return '';
  const d = new Date(isoString);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

export function AgendaListView({
  agendas,
  eventStartTime,
  eventEndTime,
  onApprove,
  onReject,
  onSchedule,
  onEdit,
}: AgendaListViewProps) {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [schedulingId, setSchedulingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [scheduleStart, setScheduleStart] = useState('');
  const [scheduleEnd, setScheduleEnd] = useState('');
  const [scheduleError, setScheduleError] = useState('');
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');

  function toggleExpand(id: string) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id))
        next.delete(id);
      else
        next.add(id);
      return next;
    });
  }

  function openSchedule(row: AgendaRow) {
    setEditingId(null);
    setSchedulingId(row.agenda_id);
    setScheduleStart(toDatetimeLocalValue(row.start_time));
    setScheduleEnd(toDatetimeLocalValue(row.end_time));
    setScheduleError('');
  }

  function openEdit(row: AgendaRow) {
    setSchedulingId(null);
    setEditingId(row.agenda_id);
    setEditName(row.name);
    setEditDescription(row.description);
  }

  function handleScheduleSubmit(agendaId: string) {
    const startIso = scheduleStart ? new Date(scheduleStart).toISOString() : '';
    const endIso = scheduleEnd ? new Date(scheduleEnd).toISOString() : '';
    const eventStartIso = eventStartTime;
    const eventEndIso = eventEndTime;
    const err = validateSchedule(startIso, endIso, eventStartIso, eventEndIso, agendas, agendaId);
    if (err) {
      setScheduleError(err);
      return;
    }
    onSchedule(agendaId, startIso, endIso);
    setSchedulingId(null);
    setScheduleError('');
  }

  function handleEditSubmit(agendaId: string) {
    onEdit(agendaId, editName, editDescription);
    setEditingId(null);
  }

  function renderActionButtons(row: AgendaRow) {
    const buttons: React.ReactNode[] = [];

    if (row.status === 'pending') {
      buttons.push(
        <Button
          key="approve"
          size="sm"
          variant="default"
          onClick={() => onApprove(row.agenda_id)}
        >
          通过
        </Button>,
      );
      buttons.push(
        <Button
          key="reject"
          size="sm"
          variant="destructive"
          onClick={() => onReject(row.agenda_id)}
        >
          驳回
        </Button>,
      );
    }

    if (row.status === 'approved') {
      buttons.push(
        <Button
          key="schedule"
          size="sm"
          variant="outline"
          onClick={() => openSchedule(row)}
        >
          排期
        </Button>,
      );
    }

    buttons.push(
      <Button
        key="edit"
        size="sm"
        variant="ghost"
        onClick={() => openEdit(row)}
      >
        编辑
      </Button>,
    );

    return buttons;
  }

  function renderTimeCell(row: AgendaRow) {
    if (row.status === 'approved' && row.start_time !== '') {
      return (
        <span>
          {formatTime(row.start_time)}
          –
          {formatTime(row.end_time)}
        </span>
      );
    }
    if (row.status === 'approved') {
      return <span className="text-xs text-muted-foreground">待排期</span>;
    }
    return null;
  }

  function renderScheduleForm(row: AgendaRow) {
    const startIso = scheduleStart ? new Date(scheduleStart).toISOString() : '';
    const endIso = scheduleEnd ? new Date(scheduleEnd).toISOString() : '';
    const isValid = validateSchedule(startIso, endIso, eventStartTime, eventEndTime, agendas, row.agenda_id) === '';

    return (
      <TableRow key={`schedule-${row.agenda_id}`}>
        <TableCell colSpan={5}>
          <div className="flex flex-col gap-2 p-2">
            <div className="flex items-center gap-4">
              <label className="text-sm text-muted-foreground">开始时间</label>
              <input
                type="datetime-local"
                className="rounded border px-2 py-1 text-sm"
                value={scheduleStart}
                onChange={(e) => {
                  setScheduleStart(e.target.value);
                  setScheduleError('');
                }}
              />
              <label className="text-sm text-muted-foreground">结束时间</label>
              <input
                type="datetime-local"
                className="rounded border px-2 py-1 text-sm"
                value={scheduleEnd}
                onChange={(e) => {
                  setScheduleEnd(e.target.value);
                  setScheduleError('');
                }}
              />
            </div>
            {scheduleError && (
              <p className="text-sm text-destructive">{scheduleError}</p>
            )}
            <div className="flex gap-2">
              <Button
                size="sm"
                disabled={!isValid}
                onClick={() => handleScheduleSubmit(row.agenda_id)}
              >
                保存
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setSchedulingId(null)}
              >
                取消
              </Button>
            </div>
          </div>
        </TableCell>
      </TableRow>
    );
  }

  function renderEditForm(row: AgendaRow) {
    return (
      <TableRow key={`edit-${row.agenda_id}`}>
        <TableCell colSpan={5}>
          <div className="flex flex-col gap-2 p-2">
            <Input
              placeholder="名称"
              value={editName}
              onChange={e => setEditName(e.target.value)}
            />
            <Textarea
              placeholder="描述"
              value={editDescription}
              onChange={e => setEditDescription(e.target.value)}
              rows={3}
            />
            <div className="flex gap-2">
              <Button
                size="sm"
                onClick={() => handleEditSubmit(row.agenda_id)}
              >
                保存
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setEditingId(null)}
              >
                取消
              </Button>
            </div>
          </div>
        </TableCell>
      </TableRow>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-4 lg:p-6">
      <h2 className="text-lg font-semibold">议程管理</h2>
      {agendas.length === 0 && (
        <p className="text-sm text-muted-foreground">暂无议程提交</p>
      )}
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>提交者</TableHead>
            <TableHead>名称</TableHead>
            <TableHead>描述</TableHead>
            <TableHead>状态</TableHead>
            <TableHead>操作</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {agendas.map(row => (
            <React.Fragment key={row.agenda_id}>
              <TableRow>
                <TableCell>
                  {row.user_profile?.user_id
                    ? (
                        <Link
                          to="/profile/$userId"
                          params={{ userId: row.user_profile.user_id }}
                          className="text-primary underline-offset-4 hover:underline"
                        >
                          {row.user_profile.nickname || row.user_profile.username || '—'}
                        </Link>
                      )
                    : (row.user_profile?.nickname || row.user_profile?.username || '—')}
                </TableCell>
                <TableCell>
                  <div className="font-medium">{row.name}</div>
                </TableCell>
                <TableCell>
                  <div
                    className={`cursor-pointer text-xs text-muted-foreground ${expandedIds.has(row.agenda_id) ? '' : 'line-clamp-2'}`}
                    onClick={() => toggleExpand(row.agenda_id)}
                  >
                    {row.description || '—'}
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex flex-col gap-1">
                    {statusBadge(row.status)}
                    {renderTimeCell(row)}
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex gap-1">
                    {renderActionButtons(row)}
                  </div>
                </TableCell>
              </TableRow>
              {schedulingId === row.agenda_id && renderScheduleForm(row)}
              {editingId === row.agenda_id && renderEditForm(row)}
            </React.Fragment>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
