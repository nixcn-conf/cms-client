import type { ChartConfig } from '@/components/ui/chart';

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts';

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart';
import { getRoleLabel } from '@/lib/permissions';

interface GlobalStatsViewProps {
  totalUsers: number;
  permissionDistribution: { level: number; count: number }[];
  eventComparison: { name: string; join_count: number; checkin_count: number }[];
}

const permDistConfig = {
  count: { label: '用户数', color: 'hsl(var(--chart-1))' },
} satisfies ChartConfig;

const eventCompConfig = {
  join_count: { label: '报名', color: 'hsl(var(--chart-1))' },
  checkin_count: { label: '签到', color: 'hsl(var(--chart-2))' },
} satisfies ChartConfig;

export function GlobalStatsView({ totalUsers, permissionDistribution, eventComparison }: GlobalStatsViewProps) {
  const permDistData = permissionDistribution.map(item => ({
    role: getRoleLabel(item.level),
    count: item.count,
  }));

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 lg:p-6">
      <h2 className="text-lg font-semibold">全局统计</h2>

      <div className="rounded-xl border p-4">
        <div className="text-sm text-muted-foreground">总用户数</div>
        <div className="text-4xl font-bold">{totalUsers.toLocaleString()}</div>
      </div>

      <div className="rounded-xl border p-4">
        <h3 className="mb-4 text-sm font-medium">权限等级分布</h3>
        <ChartContainer config={permDistConfig} className="h-48 w-full">
          <BarChart data={permDistData}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="role" tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
            <YAxis tickLine={false} axisLine={false} />
            <ChartTooltip content={<ChartTooltipContent />} />
            <Bar dataKey="count" fill="var(--color-count)" radius={4} />
          </BarChart>
        </ChartContainer>
      </div>

      <div className="rounded-xl border p-4">
        <h3 className="mb-4 text-sm font-medium">活动报名与签到对比</h3>
        <ChartContainer config={eventCompConfig} className="h-48 w-full">
          <BarChart data={eventComparison}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
            <YAxis tickLine={false} axisLine={false} />
            <ChartTooltip content={<ChartTooltipContent />} />
            <Bar dataKey="join_count" fill="var(--color-join_count)" radius={4} />
            <Bar dataKey="checkin_count" fill="var(--color-checkin_count)" radius={4} />
          </BarChart>
        </ChartContainer>
      </div>
    </div>
  );
}
