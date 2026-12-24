import { Loader2 } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Seo } from '../../components/seo/Seo';
import { useAuth } from './AuthProvider';

const loaderMeta = {
  title: 'My account | LANDSADDA',
  description: 'Manage your LANDSADDA profile, enquiries, favourites and notifications.',
  path: '/account',
  robots: 'noindex,nofollow',
  noCanonical: true,
};

/**
 * Sends guests to the login page and shows a loader while the session restores.
 * The first render is identical on the server and client, so hydration is stable.
 */
export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const location = useLocation();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted || status === 'loading') {
    return (
      <>
        <Seo meta={loaderMeta} />
        <section className="hero-grid relative overflow-hidden bg-navy py-20 text-white">
          <div
            role="status"
            aria-live="polite"
            className="mx-auto flex max-w-7xl flex-col items-center justify-center gap-3 px-5 text-white/70 sm:px-8"
          >
            <Loader2 className="h-6 w-6 animate-spin text-gold-light" aria-hidden="true" />
            <p className="text-sm font-medium">Checking your session…</p>
          </div>
        </section>
      </>
    );
  }

  if (status !== 'authenticated') {
    const redirect = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?redirect=${encodeURIComponent(redirect)}`} replace />;
  }

  return <>{children}</>;
}

/** Accepts only same-site paths for post-login redirects. */
export function safeRedirect(value: string | null): string {
  if (!value || !value.startsWith('/') || value.startsWith('//')) {
    return '/account';
  }
  return value;
}
