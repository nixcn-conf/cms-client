import { createFileRoute } from '@tanstack/react-router';
import { WorkbenchContainer } from '@/components/workbench/workbench.container';

export const Route = createFileRoute('/_workbenchLayout/')({
  component: Index,
});

function Index() {
  return <WorkbenchContainer />;
}
