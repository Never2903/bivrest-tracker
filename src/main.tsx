import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { startCloudSync } from './sync/cloud';
import './index.css';

void startCloudSync();

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {});
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
