import type { ProfileChecklistItem } from './workbench.types';
import { Link } from '@tanstack/react-router';
import { UserRound } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

export function ProfileCompletionCardView({
  userId,
  items,
  completion,
}: {
  userId: string;
  items: ProfileChecklistItem[];
  completion: number;
}) {
  return (
    <Card>
      <CardHeader>
        <CardAction>
          <Badge variant="outline">{`${completion}%`}</Badge>
        </CardAction>
        <CardTitle>资料完善度</CardTitle>
        <CardDescription>
          完善个人资料后，报名和现场交流都会更顺畅。
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="h-2 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${completion}%` }}
          />
        </div>
        <div className="grid gap-2">
          {items.map(item => (
            <div key={item.label} className="flex items-center justify-between rounded-xl border bg-muted/25 px-3 py-2 text-sm">
              <span>{item.label}</span>
              <Badge variant={item.done ? 'secondary' : 'outline'}>
                {item.done ? '已完成' : '待补充'}
              </Badge>
            </div>
          ))}
        </div>
      </CardContent>
      <CardFooter>
        <Button variant="outline" asChild>
          <Link to="/profile/$userId" params={{ userId }}>
            <UserRound className="size-4" />
            完善个人资料
          </Link>
        </Button>
      </CardFooter>
    </Card>
  );
}
