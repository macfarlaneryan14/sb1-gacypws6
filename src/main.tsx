import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { EnvironmentProvider } from './lib/EnvironmentContext.tsx';
import { AuthProvider } from './lib/AuthContext.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <EnvironmentProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </EnvironmentProvider>
    </ErrorBoundary>
  </StrictMode>
);
