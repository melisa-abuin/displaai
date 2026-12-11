import '@fontsource-variable/inter'
import '@fontsource/pacifico'
import { QueryClientProvider } from '@tanstack/react-query'
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { AuthProvider } from './auth/AuthProvider.tsx'
import { ConnectionsProvider } from './source/ConnectionsProvider.tsx'
import { LocalFolderProvider } from './source/LocalFolderProvider.tsx'
import { ErrorBoundary } from './ui/ErrorBoundary.tsx'
import './styles/tokens.css'
import './index.css'
import { persister, queryClient } from './queryClient.ts'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      {__NPM_LIFECYCLE_EVENT__ === 'dev:nocache' ? (
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <LocalFolderProvider>
              <ConnectionsProvider>
                <App />
              </ConnectionsProvider>
            </LocalFolderProvider>
          </AuthProvider>
        </QueryClientProvider>
      ) : (
        <PersistQueryClientProvider
          client={queryClient}
          persistOptions={{
            persister,
            maxAge: Infinity,
            dehydrateOptions: {
              shouldDehydrateQuery: (query) =>
                query.state.status === 'success' &&
                query.meta?.persist !== false,
            },
          }}
        >
          <AuthProvider>
            <LocalFolderProvider>
              <ConnectionsProvider>
                <App />
              </ConnectionsProvider>
            </LocalFolderProvider>
          </AuthProvider>
        </PersistQueryClientProvider>
      )}
    </ErrorBoundary>
  </StrictMode>,
)
