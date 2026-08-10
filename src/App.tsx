import { useEffect, useState } from 'react';
import { RouterProvider } from 'react-router-dom';
import { router } from '@/routes';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { useAuthStore } from '@/store/authStore';
import { TOKEN_KEY } from '@/lib/api';
import { LoadingScreen } from '@/components/LoadingScreen';

function App() {
  const restore = useAuthStore((s) => s.restore);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // Build the session from the stored token before rendering. Without this
    // the router briefly trusts stale state and can flash a protected screen to
    // someone whose token has already expired.
    restore().finally(() => setReady(true));

    // Tabs share localStorage, so signing in as another role in a second tab
    // swaps the token underneath this one. Without re-reading it, this tab
    // keeps rendering the old role's screens while its requests carry the new
    // token — which surfaced as "Requires admin role" on an admin page.
    const onStorage = (event: StorageEvent) => {
      if (event.key === TOKEN_KEY) void restore();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [restore]);

  if (!ready) return <LoadingScreen />;

  return (
    <ErrorBoundary>
      <RouterProvider router={router} />
    </ErrorBoundary>
  );
}

export default App;
