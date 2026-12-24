import { ArrowLeft, Compass } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Seo } from '../components/seo/Seo';
import { metaDescription } from '../lib/format';
import { buttonGold, buttonSecondary } from '../lib/styles';

const DEFAULT_TITLE = 'This page is not on the map';
const DEFAULT_MESSAGE =
  'The address may have changed, or the page does not exist. Return to the home page or continue browsing properties.';

export function NotFoundPage({
  title = DEFAULT_TITLE,
  message = DEFAULT_MESSAGE,
}: {
  title?: string;
  message?: string;
}) {
  const isGeneric = title === DEFAULT_TITLE;

  return (
    <>
      <Seo
        meta={{
          title: isGeneric ? 'Page not found | LANDSADDA' : `${title} | LANDSADDA`,
          description: metaDescription(message),
          path: '/404',
          robots: 'noindex,follow',
          noCanonical: true,
          status: 404,
        }}
      />
      <section className="hero-grid relative overflow-hidden bg-navy text-white">
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-gold/10 blur-3xl" aria-hidden="true" />
        <div className="relative mx-auto flex max-w-3xl flex-col items-center px-5 py-20 text-center sm:px-8 sm:py-24">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-gold-light">Error 404</p>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-5xl">{title}</h1>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-white/65 sm:text-base">{message}</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link to="/" className={buttonGold}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to home
            </Link>
            <Link
              to="/properties"
              className={buttonSecondary + ' border-white/20 bg-transparent text-white hover:border-white/40 hover:bg-white/5'}
            >
              <Compass className="h-4 w-4" aria-hidden="true" />
              Browse properties
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
