import { clsx } from 'clsx';
import { AlertCircle, ArrowLeft, ArrowRight, Inbox, Loader2, RefreshCw } from 'lucide-react';
import type { ReactNode } from 'react';
import type { PaginationMeta } from '@landsadda/shared-types';
import { buttonPrimary, buttonSecondary, cardClass, buttonSmall } from '../../lib/styles';

export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-slate-300 bg-white/70 px-6 py-14 text-slate-500"
    >
      <Loader2 className="h-6 w-6 animate-spin text-gold" aria-hidden="true" />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}

export function ErrorState({
  title = 'We could not load this page',
  message,
  onRetry,
  compact = false,
}: {
  title?: string;
  message?: string;
  onRetry?: () => void;
  compact?: boolean;
}) {
  return (
    <div
      role="alert"
      className={clsx(
        cardClass,
        'flex flex-col items-center justify-center gap-3 px-6 text-center',
        compact ? 'py-8' : 'py-14',
      )}
    >
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-red-50 text-red-600">
        <AlertCircle className="h-5 w-5" aria-hidden="true" />
      </span>
      <div>
        <h2 className="text-base font-semibold text-navy">{title}</h2>
        <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-slate-600">
          {message ?? 'The API may be offline or busy. Please try again in a moment.'}
        </p>
      </div>
      {onRetry ? (
        <button type="button" onClick={onRetry} className={buttonSecondary + ' mt-1 px-4 py-2'}>
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Try again
        </button>
      ) : null}
    </div>
  );
}

export function EmptyState({
  title,
  message,
  action,
}: {
  title: string;
  message?: string;
  action?: ReactNode;
}) {
  return (
    <div className={clsx(cardClass, 'flex flex-col items-center justify-center gap-3 px-6 py-14 text-center')}>
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-canvas text-slate-500">
        <Inbox className="h-5 w-5" aria-hidden="true" />
      </span>
      <div>
        <h2 className="text-base font-semibold text-navy">{title}</h2>
        {message ? (
          <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-slate-600">{message}</p>
        ) : null}
      </div>
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  action,
  align = 'left',
  tone = 'light',
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
  align?: 'left' | 'center';
  tone?: 'light' | 'dark';
}) {
  return (
    <div
      className={clsx(
        'flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between',
        align === 'center' && 'text-center sm:flex-col sm:items-center',
      )}
    >
      <div className={clsx('max-w-2xl', align === 'center' && 'mx-auto')}>
        {eyebrow ? (
          <p
            className={clsx(
              'text-xs font-semibold uppercase tracking-[0.2em]',
              tone === 'dark' ? 'text-gold-light' : 'text-gold',
            )}
          >
            {eyebrow}
          </p>
        ) : null}
        <h2
          className={clsx(
            'mt-2 text-2xl font-semibold tracking-tight sm:text-3xl',
            tone === 'dark' ? 'text-white' : 'text-navy',
          )}
        >
          {title}
        </h2>
        {description ? (
          <p
            className={clsx(
              'mt-3 text-sm leading-relaxed sm:text-base',
              tone === 'dark' ? 'text-white/70' : 'text-slate-600',
            )}
          >
            {description}
          </p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function Pagination({
  pagination,
  onPageChange,
}: {
  pagination: PaginationMeta | null;
  onPageChange: (page: number) => void;
}) {
  if (!pagination || pagination.totalPages <= 1) return null;

  const { page, totalPages, hasPreviousPage, hasNextPage } = pagination;
  const windowStart = Math.max(1, Math.min(page - 2, totalPages - 4));
  const windowEnd = Math.min(totalPages, windowStart + 4);
  const pages: number[] = [];

  for (let index = windowStart; index <= windowEnd; index += 1) {
    pages.push(index);
  }

  return (
    <nav aria-label="Pagination" className="mt-8 flex flex-wrap items-center justify-center gap-2">
      <button
        type="button"
        onClick={() => onPageChange(page - 1)}
        disabled={!hasPreviousPage}
        className={buttonSmall + ' border border-slate-200 bg-white text-navy hover:border-navy/30'}
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Previous
      </button>

      {pages.map((item) => (
        <button
          key={item}
          type="button"
          onClick={() => onPageChange(item)}
          aria-current={item === page ? 'page' : undefined}
          className={clsx(
            buttonSmall,
            item === page
              ? 'bg-navy text-white'
              : 'border border-slate-200 bg-white text-navy hover:border-navy/30',
          )}
        >
          {item}
        </button>
      ))}

      <button
        type="button"
        onClick={() => onPageChange(page + 1)}
        disabled={!hasNextPage}
        className={buttonSmall + ' border border-slate-200 bg-white text-navy hover:border-navy/30'}
      >
        Next
        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </nav>
  );
}

export function PageHero({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <section className="hero-grid relative overflow-hidden bg-navy text-white">
      <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-gold/10 blur-3xl" aria-hidden="true" />
      <div className="relative mx-auto max-w-7xl px-5 py-14 sm:px-8 sm:py-16 lg:px-10">
        {eyebrow ? (
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-light">{eyebrow}</p>
        ) : null}
        <h1 className="mt-3 max-w-3xl text-3xl font-semibold tracking-tight sm:text-4xl lg:text-5xl">
          {title}
        </h1>
        {description ? (
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/70 sm:text-base">
            {description}
          </p>
        ) : null}
        {children ? <div className="mt-7">{children}</div> : null}
      </div>
    </section>
  );
}

export function Breadcrumbs({
  items,
}: {
  items: Array<{ label: string; href?: string }>;
}) {
  return (
    <nav aria-label="Breadcrumb" className="text-xs text-slate-500">
      <ol className="flex flex-wrap items-center gap-1.5">
        {items.map((item, index) => (
          <li key={`${item.label}-${index}`} className="flex items-center gap-1.5">
            {index > 0 ? <span aria-hidden="true">/</span> : null}
            {item.href ? (
              <a href={item.href} className="transition-colors hover:text-navy hover:underline">
                {item.label}
              </a>
            ) : (
              <span className="font-medium text-slate-700">{item.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function Badge({
  children,
  tone = 'neutral',
}: {
  children: ReactNode;
  tone?: 'neutral' | 'gold' | 'navy' | 'green' | 'red';
}) {
  const tones = {
    neutral: 'border-slate-200 bg-canvas text-slate-700',
    gold: 'border-gold/40 bg-gold/10 text-[#8a6a2f]',
    navy: 'border-navy/15 bg-navy/5 text-navy',
    green: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    red: 'border-red-200 bg-red-50 text-red-700',
  } as const;

  return (
    <span
      className={clsx(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide',
        tones[tone],
      )}
    >
      {children}
    </span>
  );
}

export function InlineLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} className={buttonPrimary}>
      {children}
    </a>
  );
}
