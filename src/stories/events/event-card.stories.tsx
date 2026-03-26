import type { Meta, StoryObj } from '@storybook/react-vite';
import { EventCardSkeleton } from '@/components/events/event-card.skeleton';
import { EventCardView } from '@/components/events/event-card.view';
import { Button } from '@/components/ui/button';
import { exampleEvent } from './event.example';

const meta = {
  title: 'Events/EventCard',
  component: EventCardView,
} satisfies Meta<typeof EventCardView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Primary: Story = {
  args: {
    eventInfo: exampleEvent,
    actionFooter: <Button className="w-full">加入活动（示例）</Button>,
  },
};

export const Loading: Story = {
  render: () => <EventCardSkeleton />,
  args: {
    eventInfo: {
      eventId: '1',
      type: 'official',
      requireKyc: true,
      coverImage: '',
      isJoined: false,
      eventName: '',
      subtitle: '',
      description: '',
      startTime: new Date(0),
      endTime: new Date(0),
      isCheckedIn: false,
      isAgendaPublished: false,
    },
    actionFooter: <Button className="w-full">加入活动（示例）</Button>,
  },
};
