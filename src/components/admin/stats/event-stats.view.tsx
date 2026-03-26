interface EventStatsViewProps {
  joinCount: number;
  checkinCount: number;
  checkinRate: number;
  kycPassRate: number;
  agendaCount: number;
}

interface StatCardProps {
  label: string;
  value: string;
}

function StatCard({ label, value }: StatCardProps) {
  return (
    <div className="rounded-xl border p-4">
      <div className="text-sm text-muted-foreground">{label}</div>
      <div className="text-2xl font-bold">{value}</div>
    </div>
  );
}

export function EventStatsView({ joinCount, checkinCount, checkinRate, kycPassRate, agendaCount }: EventStatsViewProps) {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-4 lg:p-6">
      <h2 className="text-lg font-semibold">活动统计</h2>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <StatCard label="报名人数" value={joinCount.toLocaleString()} />
        <StatCard label="签到人数" value={checkinCount.toLocaleString()} />
        <StatCard label="签到率" value={`${(checkinRate * 100).toFixed(1)}%`} />
        <StatCard label="KYC 通过率" value={`${(kycPassRate * 100).toFixed(1)}%`} />
        <StatCard label="议程数" value={agendaCount.toLocaleString()} />
      </div>
    </div>
  );
}
