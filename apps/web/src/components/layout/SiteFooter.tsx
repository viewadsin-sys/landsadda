import { Logo } from '../brand/Logo';

const footerLinks = [
  { label: 'Platform status', href: '#status' },
  { label: 'Capabilities', href: '#capabilities' },
  { label: 'Foundation release', href: '#foundation' },
];

export function SiteFooter() {
  return (
    <footer className="bg-navy-900 text-white">
      <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 lg:px-10 lg:py-16">
        <div className="grid gap-10 md:grid-cols-[1.4fr_0.8fr_1fr] lg:gap-16">
          <div>
            <Logo />
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-white/60">
              A modern real estate discovery platform for Hyderabad and Telangana.
              Find the right property, compare what matters and invest with confidence.
            </p>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-light">
              Explore
            </h2>
            <ul className="mt-4 space-y-3 text-sm text-white/65">
              {footerLinks.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    className="transition-colors duration-200 hover:text-white focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-light focus-visible:ring-offset-4 focus-visible:ring-offset-navy-900"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-light">
              Contact
            </h2>
            <ul className="mt-4 space-y-3 text-sm text-white/65">
              <li>
                <a
                  href="mailto:hello@landsadda.com"
                  className="transition-colors duration-200 hover:text-white focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-light focus-visible:ring-offset-4 focus-visible:ring-offset-navy-900"
                >
                  hello@landsadda.com
                </a>
              </li>
              <li>Hyderabad, Telangana, India</li>
            </ul>
            <p className="mt-5 inline-flex items-center rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-medium text-white/50">
              Sprint 1 · Foundation release
            </p>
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
