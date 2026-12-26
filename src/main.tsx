import Availability from './features/Availability';

import ErrorBoundary from './components/ErrorBoundary';
import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './workspaceStyles';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary><Availability><App /></Availability></ErrorBoundary>
  </StrictMode>,
);
