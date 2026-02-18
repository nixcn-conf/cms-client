import { useNavigate } from '@tanstack/react-router';
import { isEmpty } from 'lodash-es';
import { useUserInfo } from '@/hooks/data/useUserInfo';
import { Dialog } from '../ui/dialog';
import { NicknameNeededDialogView } from './nickname-needed.dialog.view';

export function NicknameNeededDialogContainer() {
  const { data } = useUserInfo();
  const navigate = useNavigate();
  return (
    <Dialog open={isEmpty(data?.data?.nickname)}>
      <NicknameNeededDialogView onAction={() => void navigate({ to: '/profile' })} />
    </Dialog>
  );
}
