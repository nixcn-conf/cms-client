import { Link } from '@tanstack/react-router';

const tabs = [
  { label: '详情/编辑', to: '/admin/events/$eventId', exact: true },
  { label: '出勤', to: '/admin/events/$eventId/attendance', exact: false },
  { label: '议程', to: '/admin/events/$eventId/agenda', exact: false },
  { label: '统计', to: '/admin/events/$eventId/stats', exact: false },
] as const;

export function EventAdminTabs({ eventId }: { eventId: string }) {
  return (
    <div className="sticky top-(--header-height) z-10 border-b bg-background">
      <nav className="flex gap-4 px-4 lg:px-6">
        {tabs.map(tab => (
          <Link
            key={tab.to}
            to={tab.to}
            params={{ eventId }}
            activeOptions={{ exact: tab.exact }}
            className="border-b-2 border-transparent px-1 py-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground data-[status=active]:border-primary data-[status=active]:text-foreground"
          >
            {tab.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
