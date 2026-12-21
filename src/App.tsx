import { useEffect, useState } from 'react';
import { testFirestoreConnection } from './lib/firebase';
import { ErrorBoundary } from './components/shared/ErrorBoundary';
import { AdminStudio } from './pages/AdminStudio';
import { PlatformHome } from './pages/PlatformHome';
import { PublicInvitationPage } from './pages/PublicInvitationPage';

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
  if (pathname.startsWith('/admin')) {
    view = <AdminStudio onNavigate={navigate} />;
  } else if (pathname.startsWith('/i/')) {
    const slug = pathname.replace(/^\/i\//, '').split('/')[0];
    view = <PublicInvitationPage slug={slug} onNavigate={navigate} />;
  } else {
    view = <PlatformHome onNavigate={navigate} />;
  }

  return <ErrorBoundary>{view}</ErrorBoundary>;
}
