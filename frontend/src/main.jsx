import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';

import { AppProvider, AdminAuthProvider } from '@/context';
import App from './App';
import './index.css';

function ThemeAwareToaster() {
  return (
    <Toaster
      position="top-right"
      toastOptions={{
        duration: 4000,
        style: {
          background: 'rgb(var(--cp-surface))',
          color: 'var(--cp-text)',
          border: '1px solid rgb(var(--cp-border))',
          borderRadius: '10px',
          fontSize: '14px',
          boxShadow: 'var(--cp-shadow-md)',
        },
        success: { iconTheme: { primary: 'var(--cp-success)', secondary: 'rgb(var(--cp-surface))' } },
        error: { iconTheme: { primary: 'var(--cp-danger)', secondary: 'rgb(var(--cp-surface))' } },
      }}
    />
  );
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AdminAuthProvider>
          <AppProvider>
            <MotionConfig reducedMotion="user">
              <App />
              <ThemeAwareToaster />
            </MotionConfig>
          </AppProvider>
        </AdminAuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>
);
