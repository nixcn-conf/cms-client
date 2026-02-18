import type { KycSubmission } from '@/components/events/kyc/kyc.types';
import { useMutation } from '@tanstack/react-query';
import { postKycSessionMutation } from '@/client/@tanstack/react-query.gen';
import { utf8ToBase64 } from '@/lib/utils';

type CreateKycSessionBase64Payload = {
  // Cnrid
  legal_name: string;
  resident_id: string;
} | {
  // Passport
  id: string;
};

export function useCreateKycSession() {
  const mutation = useMutation({
    ...postKycSessionMutation(),
  });

  return {
    ...mutation,
    mutate: null, // Don't ever use this
    mutateAsync: async (data: KycSubmission) => {
      const payload = utf8ToBase64(JSON.stringify(
        data.method === 'cnrid'
          ? {
            legal_name: data.name,
            resident_id: data.cnrid,
          } satisfies CreateKycSessionBase64Payload
          : {
            id: data.passportId,
          } satisfies CreateKycSessionBase64Payload,
      ));
      const response = await mutation.mutateAsync({
        body: {
          identity: payload,
          type: data.method,
        },
      });
      return response;
    },
  };
}
