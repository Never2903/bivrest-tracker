import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { startCloudSync } from './sync/cloud';
import './index.css';

void startCloudSync();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
