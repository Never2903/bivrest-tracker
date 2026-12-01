import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { startCloudSync } from './sync/cloud';
import { registerPwaUpdater } from './utils/pwa';
import './index.css';

void startCloudSync();
registerPwaUpdater();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
);
