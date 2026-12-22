import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import App from './App';
import { applyTheme, initialTheme } from './components/ThemeToggle';
import './index.css';

applyTheme(initialTheme());

// Vite names files by content, so after an upgrade a tab left open asks for files that are gone.
// Reload once to pick up the new version (once: if that doesn't help, don't loop).
window.addEventListener('vite:preloadError', (e) => {
  try {
    if (Date.now() - Number(sessionStorage.getItem('meridian_reloaded_at')) < 60_000) return;
    sessionStorage.setItem('meridian_reloaded_at', String(Date.now()));
  } catch { return; }
  e.preventDefault();
  window.location.reload();
});

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 2,
    },
  },
});

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      {/* Filters live in the URL. As low-priority updates they lagged behind the keyboard and swallowed letters on slow devices */}
      <BrowserRouter useTransitions={false}>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>
);
