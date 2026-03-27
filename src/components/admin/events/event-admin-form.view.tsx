import { useForm } from '@tanstack/react-form';
import { toast } from 'sonner';
import z from 'zod';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { isOfficialAdmin } from '@/lib/permissions';
import { utf8ToBase64 } from '@/lib/utils';

const formSchema = z.object({
  name: z.string().min(1, '名称不能为空'),
  subtitle: z.string(),
  description: z.string(),
  thumbnail: z.string(),
  start_time: z.string().min(1, '开始时间不能为空'),
  end_time: z.string().min(1, '结束时间不能为空'),
  attendance_guide: z.string(),
  type: z.enum(['official', 'party']),
  enable_kyc: z.boolean(),
  is_agenda_published: z.boolean(),
  quota: z.number({ required_error: '外显上限不能为空' }).int().positive('外显上限必须为正整数'),
  limit: z.number({ required_error: '实际上限不能为空' }).int().positive('实际上限必须为正整数'),
}).refine(data => !data.start_time || !data.end_time || data.start_time < data.end_time, {
  message: '结束时间必须晚于开始时间',
  path: ['end_time'],
});

export type EventFormValues = z.infer<typeof formSchema>;

interface EventAdminFormViewProps {
  mode: 'create' | 'edit';
  permissionLevel: number;
  defaultValues?: Partial<EventFormValues>;
  isAgendaPublishBlocked?: { pendingCount: number; unscheduledCount: number } | null;
  onSubmit: (values: EventFormValues) => Promise<void>;
}

export function EventAdminFormView({
  mode,
  permissionLevel,
  defaultValues,
  isAgendaPublishBlocked,
  onSubmit,
}: EventAdminFormViewProps) {
  const form = useForm({
    defaultValues: {
      name: defaultValues?.name ?? '',
      subtitle: defaultValues?.subtitle ?? '',
      description: defaultValues?.description ?? '',
      thumbnail: defaultValues?.thumbnail ?? '',
      start_time: defaultValues?.start_time ?? '',
      end_time: defaultValues?.end_time ?? '',
      attendance_guide: defaultValues?.attendance_guide ?? '',
      type: defaultValues?.type ?? 'party',
      enable_kyc: defaultValues?.enable_kyc ?? false,
      is_agenda_published: defaultValues?.is_agenda_published ?? false,
      quota: defaultValues?.quota ?? 0,
      limit: defaultValues?.limit ?? 0,
    },
    validators: {
      onBlur: formSchema,
    },
    onSubmit: async ({ value }) => {
      try {
        await onSubmit({
          ...value,
          description: utf8ToBase64(value.description),
          attendance_guide: utf8ToBase64(value.attendance_guide),
        });
        toast.success(mode === 'create' ? '活动创建成功' : '活动更新成功');
      }
      catch {
        toast.error(mode === 'create' ? '创建失败，请重试' : '更新失败，请重试');
      }
    },
  });

  const title = mode === 'create' ? '创建活动' : '编辑活动';

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 lg:p-6">
      <h2 className="text-lg font-semibold">{title}</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          void form.handleSubmit();
        }}
        className="flex flex-col gap-4"
      >
        {/* Immutable badges in edit mode */}
        {mode === 'edit' && defaultValues?.type !== undefined && (
          <div className="flex gap-3">
            <div className="flex flex-col gap-1">
              <span className="text-sm font-medium">类型</span>
              <Badge variant="outline">
                {defaultValues.type === 'official' ? 'Official' : 'Party'}
              </Badge>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-sm font-medium">实名认证</span>
              <Badge variant={defaultValues.enable_kyc ? 'default' : 'secondary'}>
                {defaultValues.enable_kyc ? '启用' : '未启用'}
              </Badge>
            </div>
          </div>
        )}

        {/* type selector — create mode only */}
        {mode === 'create' && (
          <form.Field name="type">
            {field => (
              <Field>
                <FieldLabel htmlFor="type">活动类型</FieldLabel>
                <Select
                  value={field.state.value}
                  onValueChange={val => field.handleChange(val as 'official' | 'party')}
                  disabled={!isOfficialAdmin(permissionLevel)}
                >
                  <SelectTrigger id="type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="party">Party</SelectItem>
                    <SelectItem value="official">Official</SelectItem>
                  </SelectContent>
                </Select>
                <FieldError errors={field.state.meta.errors} />
              </Field>
            )}
          </form.Field>
        )}

        {/* enable_kyc — create mode only */}
        {mode === 'create' && (
          <form.Field name="enable_kyc">
            {field => (
              <Field orientation="horizontal" className="my-2">
                <FieldLabel htmlFor="enable_kyc">启用实名认证</FieldLabel>
                <Switch
                  id="enable_kyc"
                  checked={field.state.value}
                  onCheckedChange={val => field.handleChange(val)}
                />
              </Field>
            )}
          </form.Field>
        )}

        <form.Field name="name">
          {field => (
            <Field>
              <FieldLabel htmlFor="name">名称 *</FieldLabel>
              <Input
                id="name"
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={e => field.handleChange(e.target.value)}
              />
              <FieldError errors={field.state.meta.errors} />
            </Field>
          )}
        </form.Field>

        <form.Field name="subtitle">
          {field => (
            <Field>
              <FieldLabel htmlFor="subtitle">副标题</FieldLabel>
              <Input
                id="subtitle"
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={e => field.handleChange(e.target.value)}
              />
              <FieldError errors={field.state.meta.errors} />
            </Field>
          )}
        </form.Field>

        <form.Field name="thumbnail">
          {field => (
            <Field>
              <FieldLabel htmlFor="thumbnail">封面图片链接</FieldLabel>
              <Input
                id="thumbnail"
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={e => field.handleChange(e.target.value)}
              />
              <FieldError errors={field.state.meta.errors} />
            </Field>
          )}
        </form.Field>

        <form.Field name="start_time">
          {field => (
            <Field>
              <FieldLabel htmlFor="start_time">开始时间 *</FieldLabel>
              <Input
                id="start_time"
                type="datetime-local"
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={e => field.handleChange(e.target.value)}
              />
              <FieldError errors={field.state.meta.errors} />
            </Field>
          )}
        </form.Field>

        <form.Field name="end_time">
          {field => (
            <Field>
              <FieldLabel htmlFor="end_time">结束时间 *</FieldLabel>
              <Input
                id="end_time"
                type="datetime-local"
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={e => field.handleChange(e.target.value)}
              />
              <FieldError errors={field.state.meta.errors} />
            </Field>
          )}
        </form.Field>

        <form.Field name="quota">
          {field => (
            <Field>
              <FieldLabel htmlFor="quota">外显上限 *</FieldLabel>
              <Input
                id="quota"
                type="number"
                min={1}
                value={field.state.value || ''}
                onBlur={field.handleBlur}
                onChange={e => field.handleChange(Number(e.target.value))}
              />
              <FieldError errors={field.state.meta.errors} />
            </Field>
          )}
        </form.Field>

        <form.Field name="limit">
          {field => (
            <Field>
              <FieldLabel htmlFor="limit">实际上限 *</FieldLabel>
              <Input
                id="limit"
                type="number"
                min={1}
                value={field.state.value || ''}
                onBlur={field.handleBlur}
                onChange={e => field.handleChange(Number(e.target.value))}
              />
              <FieldError errors={field.state.meta.errors} />
            </Field>
          )}
        </form.Field>

        <form.Field name="description">
          {field => (
            <Field>
              <FieldLabel htmlFor="description">活动介绍 (Markdown)</FieldLabel>
              <Textarea
                id="description"
                rows={6}
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={e => field.handleChange(e.target.value)}
              />
              <FieldError errors={field.state.meta.errors} />
            </Field>
          )}
        </form.Field>

        <form.Field name="attendance_guide">
          {field => (
            <Field>
              <FieldLabel htmlFor="attendance_guide">参会指南 (Markdown)</FieldLabel>
              <Textarea
                id="attendance_guide"
                rows={4}
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={e => field.handleChange(e.target.value)}
              />
              <FieldError errors={field.state.meta.errors} />
            </Field>
          )}
        </form.Field>

        {/* is_agenda_published — edit mode only */}
        {mode === 'edit' && (
          <form.Field name="is_agenda_published">
            {(field) => {
              const isAlreadyPublished = field.state.value;
              const blockError = !isAlreadyPublished && isAgendaPublishBlocked
                ? isAgendaPublishBlocked.pendingCount > 0
                  ? `还有 ${isAgendaPublishBlocked.pendingCount} 个议程待审核`
                  : isAgendaPublishBlocked.unscheduledCount > 0
                    ? `还有 ${isAgendaPublishBlocked.unscheduledCount} 个已通过议程未排期`
                    : null
                : null;

              return (
                <Field orientation="horizontal" className="my-2">
                  <FieldLabel htmlFor="is_agenda_published">发布议程日程</FieldLabel>
                  <div className="flex flex-col gap-1">
                    <Switch
                      id="is_agenda_published"
                      checked={field.state.value}
                      disabled={isAlreadyPublished}
                      onCheckedChange={(val) => {
                        if (val && isAgendaPublishBlocked && (isAgendaPublishBlocked.pendingCount > 0 || isAgendaPublishBlocked.unscheduledCount > 0)) {
                          return;
                        }
                        field.handleChange(val);
                      }}
                    />
                    {blockError !== null && (
                      <span className="text-destructive text-sm">{blockError}</span>
                    )}
                    {isAlreadyPublished && (
                      <span className="text-muted-foreground text-sm">已发布，不可撤销</span>
                    )}
                  </div>
                </Field>
              );
            }}
          </form.Field>
        )}

        <div className="flex gap-2">
          <form.Subscribe
            selector={state => [state.canSubmit, state.isSubmitting]}
            children={([canSubmit, isSubmitting]) => (
              <Button type="submit" disabled={!canSubmit}>
                {isSubmitting ? <Spinner /> : (mode === 'create' ? '创建' : '保存')}
              </Button>
            )}
          />
        </div>
      </form>
    </div>
  );
}
