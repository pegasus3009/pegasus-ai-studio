import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { logError } from "./lib/errorLogger";

// Global error handler for unhandled promise rejections
window.addEventListener('unhandledrejection', (event) => {
  console.error('Unhandled promise rejection:', event.reason);
  logError(new Error(event.reason?.message || 'Unhandled promise rejection'), {
    error_stack: event.reason?.stack
  });
});

// Global error handler for runtime errors
window.addEventListener('error', (event) => {
  console.error('Runtime error:', event.error);
  logError(event.error || new Error(event.message), {
    error_stack: event.error?.stack
  });
});

createRoot(document.getElementById("root")!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
