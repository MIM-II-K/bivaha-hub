import { useEffect, useState } from 'react';
import { testFirestoreConnection } from './lib/firebase';
import { ErrorBoundary } from './components/shared/ErrorBoundary';
import { AdminStudio } from './pages/AdminStudio';
import { PlatformHome } from './pages/PlatformHome';
import { PublicInvitationPage } from './pages/PublicInvitationPage';
import { extractSlugFromPathname } from './utils/urlPaths';

export default function App() {
  const [pathname, setPathname] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/',
  );

  useEffect(() => {
    testFirestoreConnection();
  }, []);

  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = (nextPath: string) => {
    if (typeof window === 'undefined') return;
    window.history.pushState({}, '', nextPath);
    const url = new URL(nextPath, window.location.origin);
    setPathname(url.pathname);
    window.scrollTo({ top: 0 });
  };

  let view: React.ReactNode;
  const invitationSlug = pathname.startsWith('/admin')
    ? null
    : extractSlugFromPathname(pathname);

  if (pathname.startsWith('/admin')) {
    view = <AdminStudio onNavigate={navigate} />;
  } else if (invitationSlug) {
    view = <PublicInvitationPage slug={invitationSlug} onNavigate={navigate} />;
  } else {
    view = <PlatformHome onNavigate={navigate} />;
  }

  return <ErrorBoundary>{view}</ErrorBoundary>;
}
