import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Logo } from '../components/brand/Logo';

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col bg-navy text-white">
      <header className="border-b border-white/10">
        <div className="mx-auto flex h-20 max-w-7xl items-center px-5 sm:px-8 lg:px-10">
          <Link
            to="/"
            aria-label="LANDSADDA home"
            className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-light focus-visible:ring-offset-4 focus-visible:ring-offset-navy"
          >
            <Logo />
          </Link>
        </div>
      </header>

      <main className="relative flex flex-1 items-center overflow-hidden">
        <div
          className="hero-grid pointer-events-none absolute inset-0 opacity-60"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute left-1/2 top-1/2 h-[30rem] w-[30rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gold/10 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative mx-auto w-full max-w-2xl px-5 py-20 text-center sm:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-gold-light">
            Error 404
          </p>
          <h1 className="mt-5 text-4xl font-semibold tracking-[-0.03em] text-white sm:text-5xl">
            This page is not on the map.
          </h1>
          <p className="mx-auto mt-4 max-w-lg text-base leading-relaxed text-white/65">
            The address may have changed, or the page has not been built yet. Return to
            the LANDSADDA home page to continue.
          </p>
          <Link
            to="/"
            className="group mt-8 inline-flex items-center justify-center gap-2 rounded-full bg-gold px-6 py-3.5 text-sm font-semibold text-navy transition-colors duration-200 hover:bg-gold-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-navy"
          >
            <ArrowLeft
              className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-0.5"
              aria-hidden="true"
            />
            Back to home
          </Link>
        </div>
      </main>

      <footer className="border-t border-white/10 py-6 text-center text-xs text-white/40">
        © {new Date().getFullYear()} LANDSADDA · Find. Compare. Invest.
      </footer>
    </div>
  );
}
