import type { Meta, StoryObj } from '@storybook/react-vite';
import { EventGridSkeleton } from '@/components/events/event-grid/event-grid.skeleton';
import { EventGridView } from '@/components/events/event-grid/event-grid.view';
import { Button } from '@/components/ui/button';
import { Skeleton as UiSkeleton } from '@/components/ui/skeleton';
import { exampleMultiEvents } from './event.example';

const meta = {
  title: 'Events/EventGrid',
  component: EventGridView,
} satisfies Meta<typeof EventGridView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Primary: Story = {
  args: {
    events: exampleMultiEvents,
    footer: () => <Button className="w-full">加入活动</Button>,
  },
};

export const Joined: Story = {
  args: {
    events: exampleMultiEvents,
    footer: () => (
      <div className="flex flex-row justify-between w-full gap-4">
        <Button className="flex-1">签到</Button>
        <Button className="flex-1">查看详情</Button>
      </div>
    ),
  },
};

export const Empty: Story = {
  decorators: [Story => <div className="h-screen"><Story /></div>],
  args: {
    events: [],
    footer: () => <Button className="w-full">加入活动</Button>,
  },
  parameters: {
    layout: 'fullscreen',
  },
};

export const Loading: Story = {
  render: () => <EventGridSkeleton />,
  args: {
    events: [],
    footer: () => <UiSkeleton className="w-full" />,
  },
};
