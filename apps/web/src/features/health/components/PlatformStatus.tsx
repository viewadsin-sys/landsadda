import type { DependencyHealth } from '@landsadda/shared-types';
import { clsx } from 'clsx';
import {
  Activity,
  CircleAlert,
  Database,
  LoaderCircle,
  RefreshCw,
  Server,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { appConfig } from '../../../config/env';
import { usePlatformHealth } from '../hooks/usePlatformHealth';

type Tone = 'success' | 'danger' | 'warning' | 'neutral';

const toneStyles: Record<
  Tone,
  { pill: string; dot: string; iconBox: string; accent: string }
> = {
  success: {
    pill: 'bg-emerald-50 text-emerald-800 ring-emerald-600/15',
    dot: 'bg-emerald-500',
    iconBox: 'bg-emerald-50 text-emerald-700',
    accent: 'text-emerald-700',
  },
  danger: {
    pill: 'bg-rose-50 text-rose-700 ring-rose-600/15',
    dot: 'bg-rose-500',
    iconBox: 'bg-rose-50 text-rose-700',
    accent: 'text-rose-700',
  },
  warning: {
    pill: 'bg-amber-50 text-amber-800 ring-amber-600/20',
    dot: 'bg-amber-500',
    iconBox: 'bg-amber-50 text-amber-700',
    accent: 'text-amber-700',
  },
  neutral: {
    pill: 'bg-slate-100 text-slate-600 ring-slate-500/10',
    dot: 'bg-slate-400',
    iconBox: 'bg-slate-100 text-slate-600',
    accent: 'text-slate-600',
  },
};

interface StatusCardProps {
  testId: string;
  state: string;
  icon: LucideIcon;
  label: string;
  value: string;
  badge: string;
  detail: string;
  tone: Tone;
  isBusy?: boolean;
}

function StatusCard({
  testId,
  state,
  icon: Icon,
  label,
  value,
  badge,
  detail,
  tone,
  isBusy = false,
}: StatusCardProps) {
  const styles = toneStyles[tone];

  return (
    <div
      className="rounded-2xl border border-slate-200/80 bg-canvas/60 p-5"
      data-testid={testId}
      data-state={state}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className={clsx(
              'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
              styles.iconBox,
            )}
          >
            <Icon className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
          </span>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
              {label}
            </p>
            <p className="mt-0.5 text-base font-semibold text-navy">{value}</p>
          </div>
        </div>
        <span
          className={clsx(
            'inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset',
            styles.pill,
          )}
        >
          <span
            className={clsx(
              'h-1.5 w-1.5 rounded-full',
              styles.dot,
              isBusy && 'animate-pulse',
            )}
            aria-hidden="true"
          />
          {badge}
        </span>
      </div>
      <p className="mt-4 text-sm leading-relaxed text-slate-600">{detail}</p>
    </div>
  );
}

function formatTime(iso: string): string {
  const date = new Date(iso);

  if (Number.isNaN(date.getTime())) {
    return 'just now';
  }

  return new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(date);
}

function latencyPhrase(ms: number | null): string {
  if (ms === null) {
    return '';
  }

  return ms < 10 ? `in ${ms.toFixed(1)} ms` : `in ${Math.round(ms)} ms`;
}

function dependencyView(check: DependencyHealth | undefined) {
  if (!check || check.status === 'skipped') {
    return null;
  }

  if (check.status === 'up') {
    return {
      value: 'Ready',
      badge: 'Up',
      tone: 'success' as const,
      detail: `Answered ${latencyPhrase(check.latencyMs)}`,
    };
  }

  return {
    value: 'Unavailable',
    badge: 'Down',
    tone: 'danger' as const,
    detail: 'The readiness check did not pass.',
  };
}

/** Live status card. It is the Sprint 1 proof that the browser can reach the API. */
export function PlatformStatus() {
  const query = usePlatformHealth();
  const health = query.data;
  const isChecking = query.isPending;
  const isFetching = query.isFetching;

  const apiConnected = Boolean(health?.apiReachable);
  const readiness = health?.readiness ?? null;
  const databaseCheck = readiness?.checks.database;
  const redisCheck = readiness?.checks.redis;

  let overallTone: Tone = 'neutral';
  let overallBadge = 'Checking';
  let overallTitle = 'Checking the platform...';
  let overallDescription =
    'Asking the API, MySQL and Redis for their current status. This usually takes a moment.';

  if (!isChecking) {
    if (!apiConnected) {
      overallTone = 'danger';
      overallBadge = 'Offline';
      overallTitle = 'The API is not reachable right now.';
      overallDescription =
        'Start the API with "pnpm dev:api" and refresh this card. The website itself is running.';
    } else if (readiness?.status === 'ok') {
      overallTone = 'success';
      overallBadge = 'Operational';
      overallTitle = 'All systems are ready.';
      overallDescription =
        'The API is connected, and every configured dependency passed its readiness check.';
    } else if (readiness?.status === 'not_ready') {
      overallTone = 'warning';
      overallBadge = 'Attention';
      overallTitle = 'The API is online. A dependency needs attention.';
      overallDescription =
        'Check the database and Redis cards below. The API stays available while you fix them.';
    } else {
      overallTone = 'warning';
      overallBadge = 'Limited';
      overallTitle = 'The API is online. Readiness data is not available.';
      overallDescription =
        'The liveness check passed, but the readiness endpoint did not return a usable result.';
    }
  }

  const apiCard = apiConnected
    ? {
        value: 'Connected',
        badge: 'Live',
        tone: 'success' as const,
        detail: `The browser reached the API through ${appConfig.apiBaseUrl}.`,
      }
    : isChecking
      ? {
          value: 'Checking',
          badge: 'Wait',
          tone: 'neutral' as const,
          detail: 'Contacting the API health endpoint.',
        }
      : {
          value: 'Offline',
          badge: 'Down',
          tone: 'danger' as const,
          detail: 'No response from the health endpoint. Make sure the API is running.',
        };

  const databaseCardView = isChecking
    ? null
    : dependencyView(databaseCheck);

  const databaseCard = !apiConnected && !isChecking
    ? {
        value: 'Not checked',
        badge: 'Waiting',
        tone: 'neutral' as const,
        detail: 'The database check runs after the API responds.',
      }
    : databaseCardView ?? {
        value: 'Not checked',
        badge: isChecking ? 'Wait' : 'Unknown',
        tone: 'neutral' as const,
        detail: isChecking
          ? 'Waiting for the readiness response.'
          : 'The readiness endpoint did not return a database result.',
      };

  let redisCard: {
    value: string;
    badge: string;
    tone: Tone;
    detail: string;
    state: string;
  };

  if (isChecking) {
    redisCard = {
      value: 'Checking',
      badge: 'Wait',
      tone: 'neutral',
      detail: 'Waiting for the readiness response.',
      state: 'loading',
    };
  } else if (!apiConnected) {
    redisCard = {
      value: 'Not checked',
      badge: 'Waiting',
      tone: 'neutral',
      detail: 'The cache check runs after the API responds.',
      state: 'unknown',
    };
  } else if (redisCheck?.status === 'up') {
    redisCard = {
      value: 'Ready',
      badge: 'Up',
      tone: 'success',
      detail: `Answered ${latencyPhrase(redisCheck.latencyMs)}`,
      state: 'ready',
    };
  } else if (redisCheck?.status === 'down') {
    redisCard = {
      value: 'Unavailable',
      badge: 'Down',
      tone: 'danger',
      detail: 'Redis is configured but did not answer. Check the Redis service.',
      state: 'unavailable',
    };
  } else if (redisCheck?.status === 'skipped') {
    redisCard = {
      value: 'Not configured',
      badge: 'Skipped',
      tone: 'neutral',
      detail: 'REDIS_URL is not set. The cache is optional in local development.',
      state: 'skipped',
    };
  } else {
    redisCard = {
      value: 'Not checked',
      badge: 'Unknown',
      tone: 'neutral',
      detail: 'The readiness endpoint did not return a cache result.',
      state: 'unknown',
    };
  }

  const overallStyles = toneStyles[overallTone];

  return (
    <section id="status" className="relative z-10 -mt-20 pb-16 sm:-mt-24 sm:pb-24">
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        <div
          className="overflow-hidden rounded-3xl border border-white/70 bg-white shadow-[0_24px_70px_-30px_rgba(20,43,69,0.35)]"
          data-testid="platform-status"
          data-overall={overallBadge.toLowerCase()}
        >
          <div className="flex flex-col gap-5 border-b border-slate-200/80 px-6 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-8">
            <div className="flex items-start gap-4">
              <span
                className={clsx(
                  'mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl',
                  overallStyles.iconBox,
                )}
              >
                {isChecking ? (
                  <LoaderCircle className="h-5 w-5 animate-spin" aria-hidden="true" />
                ) : overallTone === 'danger' ? (
                  <CircleAlert className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Activity className="h-5 w-5" aria-hidden="true" />
                )}
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">
                    Live platform status
                  </p>
                  <span
                    className={clsx(
                      'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset',
                      overallStyles.pill,
                    )}
                    data-testid="overall-status-badge"
                  >
                    <span
                      className={clsx('h-1.5 w-1.5 rounded-full', overallStyles.dot)}
                      aria-hidden="true"
                    />
                    {overallBadge}
                  </span>
                </div>
                <h2 className="mt-2 text-2xl font-semibold tracking-tight text-navy sm:text-[28px]">
                  {overallTitle}
                </h2>
                <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600">
                  {overallDescription}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void query.refetch()}
              disabled={isFetching}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-navy px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-navy-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-70"
            >
              <RefreshCw
                className={clsx('h-4 w-4', isFetching && 'animate-spin')}
                aria-hidden="true"
              />
              {isFetching ? 'Checking' : 'Refresh status'}
            </button>
          </div>

          <div
            className="grid gap-3 px-6 py-6 sm:px-8 lg:grid-cols-3"
            aria-live="polite"
            aria-busy={isChecking}
          >
            <StatusCard
              testId="api-status"
              state={apiConnected ? 'connected' : isChecking ? 'loading' : 'offline'}
              icon={Server}
              label="API"
              value={apiCard.value}
              badge={apiCard.badge}
              detail={apiCard.detail}
              tone={apiCard.tone}
              isBusy={isChecking}
            />
            <StatusCard
              testId="database-status"
              state={
                databaseCardView
                  ? databaseCardView.value === 'Ready'
                    ? 'ready'
                    : 'unavailable'
                  : 'unknown'
              }
              icon={Database}
              label="MySQL database"
              value={databaseCard.value}
              badge={databaseCard.badge}
              detail={databaseCard.detail}
              tone={databaseCard.tone}
              isBusy={isChecking}
            />
            <StatusCard
              testId="redis-status"
              state={redisCard.state}
              icon={Zap}
              label="Redis cache"
              value={redisCard.value}
              badge={redisCard.badge}
              detail={redisCard.detail}
              tone={redisCard.tone}
              isBusy={isChecking}
            />
          </div>

          <div className="flex flex-col gap-2 border-t border-slate-200/80 bg-canvas/70 px-6 py-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-8">
            <span className="inline-flex flex-wrap items-center gap-2">
              <span className="font-medium text-slate-600">API base</span>
              <code className="rounded-md bg-white px-2 py-0.5 font-mono text-[11px] text-navy ring-1 ring-slate-200">
                {appConfig.apiBaseUrl}
              </code>
            </span>
            <span data-testid="last-checked">
              {health ? `Last checked at ${formatTime(health.checkedAt)}` : 'Waiting for the first check...'}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
