import { useQuery } from '@tanstack/react-query';
import { getStatsGlobalOptions } from '@/client/@tanstack/react-query.gen';

export function useGlobalStats() {
  return useQuery(getStatsGlobalOptions());
}
