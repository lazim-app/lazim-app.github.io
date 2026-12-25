import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { installChunkRecoveryListeners } from './lib/chunkRecovery';
import './styles/app.css';

installChunkRecoveryListeners();

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
