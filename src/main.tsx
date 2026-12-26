import Availability from './features/Availability';
import DesktopDevelopmentNotice from './features/DesktopDevelopmentNotice';

import ErrorBoundary from './components/ErrorBoundary';
import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './workspaceStyles';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary><Availability><DesktopDevelopmentNotice><App /></DesktopDevelopmentNotice></Availability></ErrorBoundary>
  </StrictMode>,
);
