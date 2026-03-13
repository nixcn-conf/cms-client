import { Link } from '@tanstack/react-router';
import { ArrowRight, Ticket } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

function StatusMetric({
  label,
  value,
  hint,
}: {
  label: string;
  value: number;
  hint: string;
}) {
  return (
    <div className="rounded-2xl border bg-background/70 p-4">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Ticket className="size-4" />
        {label}
      </div>
      <div className="mt-3 text-3xl font-semibold">{value}</div>
      <div className="mt-1 text-sm text-muted-foreground">{hint}</div>
    </div>
  );
}

export function WelcomeCardView({
  displayName,
  userId,
  joinedEventsCount,
}: {
  displayName: string;
  userId: string;
  joinedEventsCount: number;
}) {
  return (
    <Card className="@xl/main:col-span-2 @5xl/main:col-span-2">
      <CardHeader>
        <CardTitle className="text-2xl">
          {`欢迎回来，${displayName}`}
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3 @xl/main:grid-cols-3">
        <StatusMetric
          label="已报名活动"
          value={joinedEventsCount}
          hint={joinedEventsCount > 0 ? '已加入的活动总数' : '还没有报名任何活动'}
        />
      </CardContent>
      <CardFooter className="gap-3">
        <Button asChild>
          <Link to="/events">
            浏览活动
            <ArrowRight className="size-4" />
          </Link>
        </Button>
        <Button variant="outline" asChild>
          <Link to="/profile/$userId" params={{ userId }}>
            查看个人资料
          </Link>
        </Button>
      </CardFooter>
    </Card>
  );
}
