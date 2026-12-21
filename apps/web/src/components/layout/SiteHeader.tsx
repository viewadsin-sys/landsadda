import { Logo } from '../brand/Logo';

const navItems = [
  { label: 'Platform', href: '#status' },
  { label: 'Capabilities', href: '#capabilities' },
  { label: 'Foundation', href: '#foundation' },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-navy/95 backdrop-blur-md">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-3 px-4 sm:gap-4 sm:px-8 lg:px-10">
        <a
          href="#top"
          aria-label="LANDSADDA home"
          className="shrink-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-light focus-visible:ring-offset-4 focus-visible:ring-offset-navy"
        >
          <Logo />
        </a>

        <nav aria-label="Primary" className="hidden items-center gap-8 md:flex">
          {navItems.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-sm font-medium text-white/70 transition-colors duration-200 hover:text-white focus-visible:rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-light focus-visible:ring-offset-4 focus-visible:ring-offset-navy"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <a
          href="#status"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-gold/45 bg-gold/10 px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-gold-light transition-colors duration-200 hover:bg-gold/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-light focus-visible:ring-offset-2 focus-visible:ring-offset-navy sm:gap-2 sm:px-4 sm:text-xs sm:tracking-[0.14em]"
        >
          <span className="relative flex h-2 w-2" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-gold-light opacity-60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-gold-light" />
          </span>
          <span className="hidden sm:inline">Platform status</span>
          <span className="sm:hidden">Status</span>
        </a>
      </div>
    </header>
  );
}
