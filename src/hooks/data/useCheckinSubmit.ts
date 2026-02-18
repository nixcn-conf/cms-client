import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { postEventCheckinSubmitMutation } from '@/client/@tanstack/react-query.gen';

export function useCheckinSubmit() {
  return useMutation({
    ...postEventCheckinSubmitMutation(),
    onSuccess: () => {
      toast.success('签到成功');
    },
    onError: () => {
      toast.error('签到失败');
    },
  });
}
