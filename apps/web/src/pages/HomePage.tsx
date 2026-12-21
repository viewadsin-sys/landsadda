import { clsx } from 'clsx';
import {
  ArrowRight,
  CheckCircle2,
  MapPinned,
  Milestone,
  Scale,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react';
import { SiteFooter } from '../components/layout/SiteFooter';
import { SiteHeader } from '../components/layout/SiteHeader';
import { PlatformStatus } from '../features/health/components/PlatformStatus';

const primaryCta =
  'group inline-flex items-center justify-center gap-2 rounded-full bg-gold px-6 py-3.5 text-sm font-semibold text-navy transition-colors duration-200 hover:bg-gold-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-navy';

const secondaryCta =
  'inline-flex items-center justify-center gap-2 rounded-full border border-white/20 px-6 py-3.5 text-sm font-semibold text-white transition-colors duration-200 hover:border-white/40 hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-light focus-visible:ring-offset-2 focus-visible:ring-offset-navy';

const heroStats = [
  { label: 'Market', value: 'Hyderabad & Telangana' },
  { label: 'Approvals', value: 'HMDA · DTCP · RERA' },
  { label: 'Release', value: 'Foundation v0.1' },
];

const plotStyles = [
  'border-white/10 bg-white/[0.045]',
  'border-white/10 bg-white/[0.045]',
  'border-gold/30 bg-gold/15',
  'border-white/10 bg-white/[0.07]',
  'border-white/10 bg-white/[0.045]',
  'border-white/10 bg-white/[0.045]',
  'border-white/10 bg-white/[0.07]',
  'border-gold/25 bg-gold/10',
  'border-gold bg-gold',
  'border-white/10 bg-white/[0.05]',
  'border-white/10 bg-white/[0.045]',
  'border-white/10 bg-white/[0.07]',
  'border-white/10 bg-white/[0.045]',
  'border-gold/25 bg-gold/10',
  'border-white/10 bg-white/[0.045]',
  'border-white/10 bg-white/[0.05]',
  'border-white/10 bg-white/[0.07]',
  'border-white/10 bg-white/[0.045]',
  'border-white/10 bg-white/[0.045]',
  'border-white/10 bg-white/[0.05]',
  'border-white/10 bg-white/[0.07]',
  'border-white/10 bg-white/[0.045]',
  'border-white/10 bg-white/[0.045]',
  'border-white/10 bg-white/[0.045]',
];

interface Capability {
  index: string;
  icon: LucideIcon;
  title: string;
  copy: string;
}

const capabilities: Capability[] = [
  {
    index: '01',
    icon: MapPinned,
    title: 'Discover',
    copy: 'Search by location, property type and budget. See open plots, villa plots, villas, apartments and commercial land in one clear catalogue.',
  },
  {
    index: '02',
    icon: Scale,
    title: 'Compare',
    copy: 'Put properties side by side. Check price, area, facing, approvals and amenities so the trade-offs are easy to see.',
  },
  {
    index: '03',
    icon: TrendingUp,
    title: 'Invest',
    copy: 'Read plain-language market updates and location guides for Hyderabad and Telangana before you commit.',
  },
];

const foundationItems = [
  {
    title: 'React + TypeScript web app',
    copy: 'React Router, TanStack Query, React Hook Form and Tailwind CSS are configured.',
  },
  {
    title: 'Express + TypeScript API',
    copy: 'Versioned REST routes, structured logs, security headers and one error format.',
  },
  {
    title: 'MySQL 8 + Prisma',
    copy: 'The initial schema covers users, properties, leads, SEO, audit logs and more.',
  },
  {
    title: 'Docker-ready services',
    copy: 'Compose definitions for MySQL, Redis, the API and the Nginx-served web app.',
  },
  {
    title: 'Shared contracts',
    copy: 'Types and validation schemas live in workspace packages used by both apps.',
  },
  {
    title: 'Health checks',
    copy: 'Liveness and readiness endpoints report the API, MySQL and Redis in real time.',
  },
];

function HeroVisual() {
  return (
    <div className="relative mx-auto w-full max-w-xl lg:max-w-none" aria-hidden="true">
      <div className="absolute inset-x-10 top-12 h-56 rounded-full bg-gold/20 blur-3xl" />

      <div className="relative rounded-[2rem] border border-white/10 bg-white/[0.045] p-4 shadow-2xl shadow-navy-900/40 backdrop-blur-sm sm:p-5">
        <div className="rounded-[1.4rem] border border-white/10 bg-navy-900/80 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-gold-light">
                Land discovery
              </p>
              <p className="mt-1 text-sm font-medium text-white">Plotted layout preview</p>
            </div>
            <span className="shrink-0 rounded-full border border-white/15 px-3 py-1 text-[10px] font-medium uppercase tracking-[0.16em] text-white/55">
              Foundation 01
            </span>
          </div>

          <div className="mt-6 grid grid-cols-6 gap-2">
            {plotStyles.map((style, index) => (
              <div
                key={index}
                className={clsx('aspect-[4/3] rounded-lg border', style)}
              >
                {index === 8 ? (
                  <span className="flex h-full items-center justify-center text-[10px] font-bold tracking-[0.08em] text-navy">
                    01
                  </span>
                ) : null}
              </div>
            ))}
          </div>

          <div className="mt-6 flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3.5">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gold/15 text-gold-light">
                <Milestone className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-medium text-white">Roads, approvals, amenities</p>
                <p className="mt-0.5 text-[11px] text-white/45">
                  Every detail in one view
                </p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-gold-light" />
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 px-2 pb-1 pt-4 text-[10px] font-medium uppercase tracking-[0.18em] text-white/40">
          <span>Discover</span>
          <span className="text-gold">·</span>
          <span>Compare</span>
          <span className="text-gold">·</span>
          <span>Invest</span>
        </div>
      </div>
    </div>
  );
}

function Hero() {
  return (
    <section className="relative overflow-hidden bg-navy text-white">
      <div className="hero-grid pointer-events-none absolute inset-0 opacity-70" aria-hidden="true" />
      <div
        className="pointer-events-none absolute -right-40 -top-48 h-[36rem] w-[36rem] rounded-full bg-gold/15 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative mx-auto grid max-w-7xl gap-14 px-5 pb-40 pt-14 sm:px-8 sm:pb-44 sm:pt-20 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-16 lg:px-10 lg:pb-48 lg:pt-24">
        <div>
          <p className="inline-flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.22em] text-gold-light">
            <span className="h-px w-8 bg-gold" aria-hidden="true" />
            Hyderabad &amp; Telangana
          </p>

          <h1 className="mt-6 text-[2.65rem] font-semibold leading-[1.05] tracking-[-0.035em] text-white sm:text-6xl lg:text-[4.4rem]">
            Find land worth{' '}
            <span className="block text-gold-light">owning.</span>
          </h1>

          <p className="mt-6 max-w-xl text-base leading-relaxed text-white/70 sm:text-lg">
            LANDSADDA brings open plots, villa plots, villas and apartments into one
            clear view. Compare locations, approvals and prices before you invest.
          </p>

          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <a href="#status" className={primaryCta}>
              Check platform status
              <ArrowRight
                className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </a>
            <a href="#capabilities" className={secondaryCta}>
              See what we are building
            </a>
          </div>

          <dl className="mt-12 grid max-w-xl grid-cols-3 gap-5 border-t border-white/10 pt-6 sm:gap-8">
            {heroStats.map((stat) => (
              <div key={stat.label}>
                <dt className="text-[11px] font-medium uppercase tracking-[0.16em] text-white/45">
                  {stat.label}
                </dt>
                <dd className="mt-1.5 text-[13px] font-medium leading-snug text-white sm:text-sm">
                  {stat.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <HeroVisual />
      </div>
    </section>
  );
}

function Capabilities() {
  return (
    <section id="capabilities" className="bg-white py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gold">
            Built for confident decisions
          </p>
          <h2 className="mt-4 text-3xl font-semibold tracking-[-0.025em] text-navy sm:text-4xl">
            A clearer way to find your next address.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-slate-600">
            Property research should not live across ten tabs and a dozen phone calls.
            LANDSADDA brings the facts that matter into one place.
          </p>
        </div>

        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {capabilities.map(({ icon: Icon, index, title, copy }) => (
            <article
              key={title}
              className="group relative overflow-hidden rounded-3xl border border-slate-200/80 bg-canvas p-7 transition-colors duration-200 hover:border-gold/50"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-navy text-gold-light">
                  <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                </span>
                <span className="text-xs font-semibold tracking-[0.2em] text-slate-400">
                  {index}
                </span>
              </div>
              <h3 className="mt-7 text-xl font-semibold tracking-tight text-navy">
                {title}
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">{copy}</p>
              <span
                className="mt-7 block h-px w-10 bg-gold transition-all duration-200 group-hover:w-16"
                aria-hidden="true"
              />
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function Foundation() {
  return (
    <section id="foundation" className="border-y border-slate-200/70 bg-canvas py-20 sm:py-24">
      <div className="mx-auto grid max-w-7xl gap-12 px-5 sm:px-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-start lg:gap-16 lg:px-10">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gold">
            Foundation release · Sprint 1
          </p>
          <h2 className="mt-4 text-3xl font-semibold tracking-[-0.025em] text-navy sm:text-4xl">
            Built on a solid base, ready to grow.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-slate-600">
            Before a single listing goes live, the platform needs a secure core.
            Sprint 1 puts that core in place: one monorepo, a typed API, a MySQL data
            model and a web app that can talk to it.
          </p>
          <p className="mt-3 text-base leading-relaxed text-slate-600">
            Property discovery, accounts, enquiries and the admin dashboard build on
            this base in the next sprints.
          </p>
          <a
            href="#status"
            className="group mt-8 inline-flex items-center justify-center gap-2 rounded-full bg-navy px-6 py-3.5 text-sm font-semibold text-white transition-colors duration-200 hover:bg-navy-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
          >
            See the live connection
            <ArrowRight
              className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </a>
        </div>

        <ul className="grid gap-3 sm:grid-cols-2">
          {foundationItems.map((item) => (
            <li
              key={item.title}
              className="flex gap-3 rounded-2xl border border-slate-200/80 bg-white p-5"
            >
              <CheckCircle2
                className="mt-0.5 h-5 w-5 shrink-0 text-gold"
                strokeWidth={1.9}
                aria-hidden="true"
              />
              <div>
                <h3 className="text-sm font-semibold text-navy">{item.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">{item.copy}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function HomePage() {
  return (
    <div id="top" className="min-h-screen bg-canvas text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-white focus:px-5 focus:py-3 focus:text-sm focus:font-semibold focus:text-navy focus:shadow-lg"
      >
        Skip to main content
      </a>

      <SiteHeader />

      <main id="main-content">
        <Hero />
        <PlatformStatus />
        <Capabilities />
        <Foundation />
      </main>

      <SiteFooter />
    </div>
  );
}
