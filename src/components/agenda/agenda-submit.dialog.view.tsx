import type React from 'react';
import { useForm } from '@tanstack/react-form';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

interface AgendaSubmitDialogViewProps {
  mode: 'create' | 'edit';
  defaultValues?: { name: string; description: string };
  isBlocked: boolean;
  blockReason?: string;
  onSubmit: (values: { name: string; description: string }) => Promise<void>;
  trigger: React.ReactNode;
}

export function AgendaSubmitDialogView({
  mode,
  defaultValues,
  isBlocked,
  blockReason,
  onSubmit,
  trigger,
}: AgendaSubmitDialogViewProps) {
  const [open, setOpen] = useState(false);

  const form = useForm({
    defaultValues: {
      name: defaultValues?.name ?? '',
      description: defaultValues?.description ?? '',
    },
    onSubmit: async ({ value }) => {
      await onSubmit(value);
      setOpen(false);
      form.reset();
    },
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{mode === 'create' ? '提交议程' : '编辑议程'}</DialogTitle>
        </DialogHeader>
        {isBlocked
          ? (
              <p className="text-sm text-muted-foreground">{blockReason ?? '当前无法提交议程'}</p>
            )
          : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void form.handleSubmit();
                }}
              >
                <div className="flex flex-col gap-4 py-4">
                  <form.Field
                    name="name"
                    validators={{
                      onChange: ({ value }) => {
                        if (value.length === 0)
                          return '请填写名称';
                        if (value.length > 255)
                          return '名称最多 255 字';
                        return undefined;
                      },
                    }}
                  >
                    {field => (
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor={field.name}>名称</Label>
                        <Input
                          id={field.name}
                          value={field.state.value}
                          onBlur={field.handleBlur}
                          onChange={e => field.handleChange(e.target.value)}
                        />
                        {field.state.meta.errors.length > 0 && (
                          <p className="text-xs text-destructive">{String(field.state.meta.errors[0])}</p>
                        )}
                      </div>
                    )}
                  </form.Field>
                  <form.Field
                    name="description"
                    validators={{
                      onChange: ({ value }) => value.length === 0 ? '请填写描述' : undefined,
                    }}
                  >
                    {field => (
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor={field.name}>描述</Label>
                        <Textarea
                          id={field.name}
                          rows={4}
                          value={field.state.value}
                          onBlur={field.handleBlur}
                          onChange={e => field.handleChange(e.target.value)}
                        />
                        {field.state.meta.errors.length > 0 && (
                          <p className="text-xs text-destructive">{String(field.state.meta.errors[0])}</p>
                        )}
                      </div>
                    )}
                  </form.Field>
                </div>
                <DialogFooter>
                  <form.Subscribe selector={state => state.isSubmitting}>
                    {isSubmitting => (
                      <Button type="submit" disabled={isSubmitting}>
                        {isSubmitting ? '提交中…' : (mode === 'create' ? '提交' : '保存')}
                      </Button>
                    )}
                  </form.Subscribe>
                </DialogFooter>
              </form>
            )}
      </DialogContent>
    </Dialog>
  );
}
