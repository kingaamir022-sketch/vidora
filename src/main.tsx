import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { hydrateAuthStore } from './lib/auth';
import './index.css';

// CapCut-fix (Y5): telemetry removed — uncaught errors go to the console
// only; nothing is collected or stored.
window.addEventListener('error', (event) => {
  console.error(event.message ? `Error: ${event.message}` : 'Unknown error');
});
window.addEventListener('unhandledrejection', (event) => {
  const reason = event.reason instanceof Error ? event.reason.message : String(event.reason ?? 'Unknown error');
  console.error(`Unhandled promise rejection: ${reason}`);
});

const root = document.getElementById('root');
if (!root) throw new Error('Root element #root not found');

// v1.0.31: restore the saved login BEFORE the first paint, so a signed-in
// user goes straight to Home instead of flashing the Sign in screen.
// The 2 s cap means a stuck store can never block the launch.
const renderApp = () => {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
};
Promise.race([
  hydrateAuthStore(),
  new Promise((resolve) => setTimeout(resolve, 2000)),
])
  .catch(() => {})
  .then(renderApp);
