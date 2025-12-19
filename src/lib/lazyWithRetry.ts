import { lazy, ComponentType } from 'react';

type ComponentModule = { default: ComponentType<unknown> };

export function lazyWithRetry(
  componentImport: () => Promise<ComponentModule>,
  retries = 3,
  interval = 1000
): React.LazyExoticComponent<ComponentType<unknown>> {
  return lazy(async () => {
    let lastError: Error | undefined;

    for (let i = 0; i < retries; i++) {
      try {
        return await componentImport();
      } catch (error) {
        lastError = error as Error;
        
        // If this is a chunk load error, wait and retry
        if (i < retries - 1) {
          await new Promise(resolve => setTimeout(resolve, interval));
          
          // Force reload if all retries fail on the last attempt
          if (i === retries - 2) {
            // Clear module cache and try one more time
            const url = new URL(window.location.href);
            url.searchParams.set('_refresh', Date.now().toString());
          }
        }
      }
    }

    // If all retries failed, try a page reload as last resort
    const hasReloaded = sessionStorage.getItem('chunk_reload');
    if (!hasReloaded) {
      sessionStorage.setItem('chunk_reload', 'true');
      window.location.reload();
    } else {
      sessionStorage.removeItem('chunk_reload');
    }

    throw lastError;
  });
}
