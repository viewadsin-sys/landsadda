import { QueryClient } from '@tanstack/react-query';

/** Creates a QueryClient with settings suited to the current runtime. */
export function createQueryClient(): QueryClient {
  const isServer = typeof window === 'undefined';

  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: isServer ? false : 1,
        retryOnMount: false,
        refetchOnWindowFocus: false,
      },
    },
  });
}
