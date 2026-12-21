import { clsx } from 'clsx';

interface LogoProps {
  /** Use "light" on navy/dark surfaces and "dark" on white/canvas surfaces. */
  tone?: 'light' | 'dark';
  className?: string;
}

export function Logo({ tone = 'light', className }: LogoProps) {
  return (
    <span className={clsx('inline-flex items-center gap-2.5 sm:gap-3', className)}>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-gold/50 bg-gold/10 sm:h-10 sm:w-10">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="h-[18px] w-[18px] text-gold-light sm:h-5 sm:w-5"
          aria-hidden="true"
        >
          <path
            d="M5 19V9l7-4 7 4v10"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M9.5 19v-5.5h5V19M4 19h16"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span
          className={clsx(
            'text-[15px] font-semibold tracking-[0.13em] sm:text-[17px] sm:tracking-[0.18em]',
            tone === 'light' ? 'text-white' : 'text-navy',
          )}
        >
          LANDSADDA
        </span>
        <span
          className={clsx(
            'mt-1 text-[8px] font-medium uppercase tracking-[0.2em] sm:mt-1.5 sm:text-[9px] sm:tracking-[0.27em]',
            tone === 'light' ? 'text-white/50' : 'text-slate-500',
          )}
        >
          Find. Compare. Invest.
        </span>
      </span>
    </span>
  );
}
