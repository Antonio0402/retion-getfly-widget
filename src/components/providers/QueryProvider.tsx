'use client';

import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { shouldRetryQuery } from '@/lib/query-keys';

interface QueryProviderProps {
  children: React.ReactNode;
}

/**
 * Client-side QueryClient provider configured for Retion's 395 x 300 iframe:
 * disables focus/reconnect refetches so interacting with the host chatbox
 * never triggers redundant Getfly API requests.
 */
export function QueryProvider({ children }: QueryProviderProps) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            refetchOnWindowFocus: false,
            refetchOnReconnect: false,
            retry: shouldRetryQuery,
            gcTime: 15 * 60 * 1000,
          },
          mutations: {
            retry: false,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}
