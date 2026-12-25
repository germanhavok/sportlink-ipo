'use client';

import { defaultShouldDehydrateQuery, isServer, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as React from 'react';
import getQueryClient from './_getQueryClient';

const makeQueryClient = () => {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60 * 1000,
      },
      dehydrate: {
        shouldDehydrateQuery: (query) => defaultShouldDehydrateQuery(query) || query.state.status === 'pending',
        shouldRedactErrors: () => false,
      },
    },
  });
};

let browserQueryClient: QueryClient | undefined = undefined;

const combinedGetQueryClient = () => {
  if (isServer) {
    return getQueryClient();
  } else {
    if (!browserQueryClient) {
      browserQueryClient = makeQueryClient();
    }

    return browserQueryClient;
  }
};

export const QueryProvider = ({ children }: { children: React.ReactNode }) => {
  const queryClient = combinedGetQueryClient();

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
};
