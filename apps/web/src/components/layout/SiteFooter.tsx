import { Link } from 'react-router-dom';
import { Logo } from '../brand/Logo';

const exploreLinks = [
  { label: 'All properties', to: '/properties' },
  { label: 'Locations', to: '/locations' },
  { label: 'Developers', to: '/developers' },
  { label: 'Blog', to: '/blog' },
];

const companyLinks = [
  { label: 'Contact us', to: '/contact' },
  { label: 'Privacy Policy', to: '/privacy-policy' },
  { label: 'Terms of Use', to: '/terms-of-use' },
  { label: 'Disclaimer', to: '/disclaimer' },
];

const quickLinks = [
  { label: 'Open plots', to: '/properties?category=OPEN_PLOTS' },
  { label: 'Villa plots', to: '/properties?category=VILLA_PLOTS' },
  { label: 'Villas', to: '/properties?category=VILLAS' },
  { label: 'Apartments', to: '/properties?category=APARTMENTS' },
];

const linkClass =
  'transition-colors duration-200 hover:text-white focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-light focus-visible:ring-offset-4 focus-visible:ring-offset-navy-900';

export function SiteFooter() {
  return (
    <footer className="bg-navy-900 text-white">
      <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 lg:px-10 lg:py-16">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_0.8fr_0.8fr_0.9fr] lg:gap-12">
          <div>
            <Logo />
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-white/60">
              A modern real estate discovery platform for Hyderabad and Telangana.
              Find the right property, compare what matters and invest with confidence.
            </p>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-light">Explore</h2>
            <ul className="mt-4 space-y-3 text-sm text-white/65">
              {exploreLinks.map((link) => (
                <li key={link.to}>
                  <Link to={link.to} className={linkClass}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-light">Popular</h2>
            <ul className="mt-4 space-y-3 text-sm text-white/65">
              {quickLinks.map((link) => (
                <li key={link.to}>
                  <Link to={link.to} className={linkClass}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-light">Company</h2>
            <ul className="mt-4 space-y-3 text-sm text-white/65">
              {companyLinks.map((link) => (
                <li key={link.to}>
                  <Link to={link.to} className={linkClass}>
                    {link.label}
                  </Link>
                </li>
              ))}
              <li>
                <a href="mailto:hello@landsadda.com" className={linkClass}>
                  hello@landsadda.com
                </a>
              </li>
            </ul>
            <p className="mt-5 text-sm text-white/50">Hyderabad, Telangana, India</p>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-2 border-t border-white/10 pt-6 text-xs text-white/45 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} LANDSADDA. All rights reserved.</p>
          <p>Find. Compare. Invest.</p>
        </div>
      </div>
    </footer>
  );
}
