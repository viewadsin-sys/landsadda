import '@fontsource-variable/inter';
import {
  HydrationBoundary,
  QueryClientProvider,
  type DehydratedState,
} from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { AuthProvider } from './features/auth/AuthProvider';
import { createQueryClient } from './lib/query-client';
import './index.css';

declare global {
  interface Window {
    __QUERY_STATE__?: DehydratedState;
  }
}

const container = document.getElementById('root');

if (!container) {
  throw new Error('Root element #root was not found.');
}

const queryClient = createQueryClient();

const application = (
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <HydrationBoundary state={window.__QUERY_STATE__}>
        <BrowserRouter>
          <AuthProvider>
            <App />
          </AuthProvider>
        </BrowserRouter>
      </HydrationBoundary>
    </QueryClientProvider>
  </StrictMode>
);

// Server-rendered pages contain real markup. Static shells contain only a placeholder comment.
if (container.firstElementChild) {
  hydrateRoot(container, application);
} else {
  createRoot(container).render(application);
}
