import { useUserInfo } from '@/hooks/data/useUserInfo';
import { NavUserView } from './nav-user.view';

export function NavUserContainer() {
  const { data } = useUserInfo();
  return (
    <NavUserView
      user={data.data!}
    />
  );
}
