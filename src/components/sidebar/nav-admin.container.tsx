import { useUserInfo } from '@/hooks/data/useUserInfo';
import { navAdmin } from '@/lib/permissions';
import { NavAdmin } from './nav-admin.view';

export function NavAdminContainer() {
  const { data } = useUserInfo();
  const level = data.data?.permission_level ?? 0;
  const visibleItems = navAdmin.filter(item => level >= item.minLevel);

  if (visibleItems.length === 0) {
    return null;
  }

  return <NavAdmin items={visibleItems} />;
}
