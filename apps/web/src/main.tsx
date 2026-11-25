import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { DesktopOverlay } from './desktop/DesktopOverlay';
import './style.css';
import './site.css';
import './desktop/desktop.css';
import './desktop/workspace.css';
import './desktop/settings-layout.css';

const root = createRoot(document.getElementById('root')!);
root.render(
  <React.StrictMode>
    {window.kkaddakOverlay ? <DesktopOverlay /> : <App />}
  </React.StrictMode>,
);
