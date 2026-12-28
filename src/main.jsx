import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/zen-old-mincho/latin-400.css';
import '@fontsource/zen-kaku-gothic-new/latin-400.css';
import '@fontsource/zen-kaku-gothic-new/latin-500.css';
import './index.css';
import App from './App.jsx';
import { AppDataProvider } from './state/AppData.jsx';
import { TimerProvider } from './state/Timer.jsx';
import { VideoProvider } from './state/Video.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AppDataProvider>
      <TimerProvider>
        <VideoProvider>
          <App />
        </VideoProvider>
      </TimerProvider>
    </AppDataProvider>
  </StrictMode>,
);
