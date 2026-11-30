import './homepage/cyber-home.css';
import './ui/styles.css';
import './ui/web-blue.css';
import "./desktop/desktop-theme.css";
import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './account/profile.css';
import { DesktopOverlay } from './desktop/DesktopOverlay';

const root = createRoot(document.getElementById('root')!);
root.render(
  <React.StrictMode>
    {window.kkaddakOverlay ? <DesktopOverlay /> : window.kkaddakDesktop ? <App /> : (
      <App />
    )}
  </React.StrictMode>,
);
