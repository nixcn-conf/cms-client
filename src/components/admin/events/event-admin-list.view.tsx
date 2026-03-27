import type React from 'react';
import {
  IconCalendarEvent,
  IconEdit,
  IconFileText,
  IconTrash,
  IconUsers,
} from '@tabler/icons-react';
import { Link } from '@tanstack/react-router';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { isOfficialAdmin } from '@/lib/permissions';

export interface AdminEventRow {
  event_id: string;
  name: string;
  type: string;
  thumbnail: string;
  start_time: string;
  end_time: string;
  join_count: number;
  checkin_count: number;
  enable_kyc: boolean;
}

interface EventAdminListViewProps {
  events: AdminEventRow[];
  total: number;
  page: number;
  pageSize: number;
  sortBy: string;
  sortDir: 'asc' | 'desc';
  typeFilter: string | undefined;
  permissionLevel: number;
  onPageChange: (page: number) => void;
  onSortChange: (sortBy: string) => void;
  onTypeFilterChange: (type: string | undefined) => void;
  onDelete: (eventId: string) => void;
}

interface SortableHeaderProps {
  column: string;
  sortBy: string;
  sortDir: 'asc' | 'desc';
  onSortChange: (col: string) => void;
  children: React.ReactNode;
}

function SortableHeader({ column, sortBy, sortDir, onSortChange, children }: SortableHeaderProps) {
  const isActive = sortBy === column;
  return (
    <TableHead
      className="cursor-pointer select-none"
      onClick={() => onSortChange(column)}
    >
      <span className="flex items-center gap-1">
        {children}
        {isActive && (sortDir === 'asc' ? '↑' : '↓')}
      </span>
    </TableHead>
  );
}

export function EventAdminListView({
  events,
  total,
  page,
  pageSize,
  sortBy,
  sortDir,
  typeFilter,
  permissionLevel,
  onPageChange,
  onSortChange,
  onTypeFilterChange,
  onDelete,
}: EventAdminListViewProps) {
  const totalPages = Math.ceil(total / pageSize);
  const showTypeFilter = isOfficialAdmin(permissionLevel);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-4 lg:p-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">活动管理</h2>
        <Button asChild>
          <Link to="/admin/events/new">创建活动</Link>
        </Button>
      </div>

      {showTypeFilter && (
        <Tabs value={typeFilter ?? 'all'} onValueChange={v => onTypeFilterChange(v === 'all' ? undefined : v)} className="gap-0">
          <TabsList className="w-full sm:w-auto">
            <TabsTrigger className="flex-1 sm:min-w-24" value="all">全部</TabsTrigger>
            <TabsTrigger className="flex-1 sm:min-w-24" value="official">Official</TabsTrigger>
            <TabsTrigger className="flex-1 sm:min-w-24" value="party">Party</TabsTrigger>
          </TabsList>
        </Tabs>
      )}

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-12" />
            <SortableHeader column="name" sortBy={sortBy} sortDir={sortDir} onSortChange={onSortChange}>名称</SortableHeader>
            <TableHead>类型</TableHead>
            <SortableHeader column="start_time" sortBy={sortBy} sortDir={sortDir} onSortChange={onSortChange}>开始时间</SortableHeader>
            <SortableHeader column="join_count" sortBy={sortBy} sortDir={sortDir} onSortChange={onSortChange}>报名数</SortableHeader>
            <SortableHeader column="checkin_count" sortBy={sortBy} sortDir={sortDir} onSortChange={onSortChange}>签到数</SortableHeader>
            <TableHead>操作</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {events.map(event => (
            <TableRow key={event.event_id}>
              <TableCell>
                {event.thumbnail
                  ? <img src={event.thumbnail} alt="" className="size-10 rounded object-cover" />
                  : <div className="size-10 rounded bg-muted" />}
              </TableCell>
              <TableCell className="font-medium">{event.name}</TableCell>
              <TableCell>
                <Badge variant={event.type === 'official' ? 'default' : 'secondary'}>
                  {event.type === 'official' ? 'Official' : 'Party'}
                </Badge>
              </TableCell>
              <TableCell className="text-muted-foreground">
                {new Date(event.start_time).toLocaleDateString('zh-CN')}
              </TableCell>
              <TableCell>{event.join_count}</TableCell>
              <TableCell>{event.checkin_count}</TableCell>
              <TableCell>
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" asChild>
                    <Link to="/admin/events/$eventId" params={{ eventId: event.event_id }}>
                      <IconEdit className="size-4" />
                    </Link>
                  </Button>
                  <Button variant="ghost" size="icon" asChild>
                    <Link to="/admin/events/$eventId/attendance" params={{ eventId: event.event_id }}>
                      <IconUsers className="size-4" />
                    </Link>
                  </Button>
                  <Button variant="ghost" size="icon" asChild>
                    <Link to="/admin/events/$eventId/agenda" params={{ eventId: event.event_id }}>
                      <IconFileText className="size-4" />
                    </Link>
                  </Button>
                  <Button variant="ghost" size="icon" asChild>
                    <Link to="/admin/events/$eventId/stats" params={{ eventId: event.event_id }}>
                      <IconCalendarEvent className="size-4" />
                    </Link>
                  </Button>
                  {isOfficialAdmin(permissionLevel) && (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        // eslint-disable-next-line no-alert
                        if (window.confirm('确定要删除此活动吗？此操作不可撤销。')) {
                          onDelete(event.event_id);
                        }
                      }}
                    >
                      <IconTrash className="size-4" />
                    </Button>
                  )}
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
          >
            上一页
          </Button>
          <span className="text-sm text-muted-foreground">
            {page}
            {' '}
            /
            {' '}
            {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
          >
            下一页
          </Button>
        </div>
      )}
    </div>
  );
}
