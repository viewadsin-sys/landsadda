import type { ReactNode } from 'react';
import { LockKeyhole } from 'lucide-react';
import { cardClass } from '../../lib/styles';

export function AuthShell({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <section className="hero-grid relative overflow-hidden bg-navy py-12 sm:py-16">
      <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-gold/10 blur-3xl" aria-hidden="true" />
      <div className="relative mx-auto max-w-md px-5 sm:px-8">
        <div className={`${cardClass} p-6 sm:p-8`}>
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy text-gold-light">
            <LockKeyhole className="h-5 w-5" aria-hidden="true" />
          </span>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-navy">{title}</h1>
          {description ? (
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{description}</p>
          ) : null}
          <div className="mt-6">{children}</div>
        </div>
        {footer ? <div className="mt-5 text-center text-sm text-white/70">{footer}</div> : null}
      </div>
    </section>
  );
}

export function FormAlert({
  kind = 'error',
  children,
}: {
  kind?: 'error' | 'success' | 'info';
  children: ReactNode;
}) {
  const styles = {
    error: 'border-red-200 bg-red-50 text-red-700',
    success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    info: 'border-gold/40 bg-gold/10 text-[#6d5326]',
  } as const;

  return (
    <div
      role={kind === 'error' ? 'alert' : 'status'}
      className={`rounded-xl border px-4 py-3 text-sm leading-relaxed ${styles[kind]}`}
    >
      {children}
    </div>
  );
}
