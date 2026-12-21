import { useQuery } from '@tanstack/react-query';
import { fetchPlatformHealth, platformHealthQueryKey } from '../api/health.api';

/**
 * Polls the API health endpoints while the status card is on screen.
 * The manual Refresh button calls refetch() for an immediate check.
 */
export function usePlatformHealth() {
  return useQuery({
    queryKey: platformHealthQueryKey,
    queryFn: fetchPlatformHealth,
    staleTime: 15_000,
    refetchInterval: 60_000,
    retry: 1,
  });
}
