import type { AuthUser } from '@landsadda/shared-types';
import { updateProfileSchema } from '@landsadda/validation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  Clock,
  Heart,
  LogOut,
  Mail,
  MessageSquareText,
  Trash2,
  UserRound,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { FormAlert } from '../components/auth/AuthShell';
import { PropertyCard, PropertyGridSkeleton } from '../components/property/PropertyCard';
import { Seo } from '../components/seo/Seo';
import {
  Badge,
  EmptyState,
  ErrorState,
  LoadingState,
  Pagination,
} from '../components/ui/States';
import {
  favoritesQuery,
  markAllNotificationsRead,
  markNotificationRead,
  myEnquiriesQuery,
  notificationsQuery,
  recentlyViewedQuery,
  removeFavorite,
  updateProfile,
} from '../features/account/api';
import { useAuth } from '../features/auth/AuthProvider';
import {
  enquirySourceLabels,
  enquiryStatusLabels,
  formatDate,
  formatDateTime,
  truncate,
} from '../lib/format';
import { errorMessage, fieldErrorsFrom } from '../lib/form-errors';
import { buttonPrimary, buttonSecondary, cardClass, fieldErrorClass, inputClass, labelClass } from '../lib/styles';

type TabId = 'overview' | 'enquiries' | 'favorites' | 'activity' | 'notifications';

const TABS: Array<{ id: TabId; label: string }> = [
  { id: 'overview', label: 'Profile' },
  { id: 'enquiries', label: 'My enquiries' },
  { id: 'favorites', label: 'Favourites' },
  { id: 'activity', label: 'Recently viewed' },
  { id: 'notifications', label: 'Notifications' },
];

const accountMeta = {
  title: 'My account | LANDSADDA',
  description: 'Manage your LANDSADDA profile, enquiries, favourites and notifications.',
  path: '/account',
  robots: 'noindex,nofollow',
  noCanonical: true,
};

function PanelHeading({ title, description }: { title: string; description?: string }) {
  return (
    <div className="mb-5">
      <h2 className="text-xl font-semibold tracking-tight text-navy">{title}</h2>
      {description ? <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{description}</p> : null}
    </div>
  );
}

function ProfilePanel({ user, onUpdated }: { user: AuthUser; onUpdated: () => Promise<void> }) {
  const [status, setStatus] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<{ name: string; phone: string }>({
    defaultValues: { name: user.name, phone: user.phone ?? '' },
  });

  async function onSubmit(values: { name: string; phone: string }) {
    setStatus(null);
    const parsed = updateProfileSchema.safeParse({
      name: values.name,
      phone: values.phone.trim() ? values.phone : null,
    });

    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === 'name' || key === 'phone') {
          setError(key, { type: 'validation', message: issue.message });
        }
      }
      return;
    }

    try {
      await updateProfile(parsed.data);
      await onUpdated();
      setStatus({ kind: 'success', message: 'Your profile has been updated.' });
    } catch (error) {
      const fields = fieldErrorsFrom(error);
      if (fields.name) setError('name', { type: 'server', message: fields.name });
      if (fields.phone) setError('phone', { type: 'server', message: fields.phone });
      if (!fields.name && !fields.phone) {
        setStatus({ kind: 'error', message: errorMessage(error, 'Could not update your profile. Please try again.') });
      }
    }
  }

  return (
    <div className={`${cardClass} p-6 sm:p-7`}>
      <PanelHeading title="Profile details" description="Update your name and mobile number. Your email address is used to sign in." />

      {status ? <FormAlert kind={status.kind}>{status.message}</FormAlert> : null}

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200/80 bg-canvas px-4 py-3">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            <Mail className="h-3.5 w-3.5" aria-hidden="true" />
            Email
          </p>
          <p className="mt-1 break-all text-sm font-semibold text-navy">{user.email}</p>
          <p className="mt-1 text-xs text-slate-500">
            {user.emailVerifiedAt ? `Verified on ${formatDate(user.emailVerifiedAt)}` : (
              <Link to={`/verify-email?email=${encodeURIComponent(user.email)}`} className="font-medium text-navy underline underline-offset-2">
                Verify your email
              </Link>
            )}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200/80 bg-canvas px-4 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Member since</p>
          <p className="mt-1 text-sm font-semibold text-navy">{formatDate(user.createdAt)}</p>
          <p className="mt-1 text-xs text-slate-500">
            {user.roles.map((role) => role.name).join(', ') || 'Member'}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="profile-name" className={labelClass}>
              Full name
            </label>
            <input
              id="profile-name"
              type="text"
              autoComplete="name"
              aria-invalid={errors.name ? true : undefined}
              className={inputClass}
              {...register('name')}
            />
            {errors.name ? <p className={fieldErrorClass}>{errors.name.message}</p> : null}
          </div>

          <div>
            <label htmlFor="profile-phone" className={labelClass}>
              Mobile number
            </label>
            <input
              id="profile-phone"
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              placeholder="10-digit mobile number"
              aria-invalid={errors.phone ? true : undefined}
              className={inputClass}
              {...register('phone')}
            />
            {errors.phone ? <p className={fieldErrorClass}>{errors.phone.message}</p> : null}
          </div>
        </div>

        <button type="submit" disabled={isSubmitting} className={buttonPrimary}>
          {isSubmitting ? 'Saving…' : 'Save changes'}
        </button>
      </form>
    </div>
  );
}

function EnquiriesPanel() {
  const [page, setPage] = useState(1);
  const query = useQuery(myEnquiriesQuery(page, 10));
  const items = query.data?.items ?? [];

  return (
    <div>
      <PanelHeading
        title="My enquiries"
        description="Every enquiry you have sent from LANDSADDA, with its current status."
      />

      {query.isPending ? (
        <LoadingState label="Loading your enquiries…" />
      ) : query.isError ? (
        <ErrorState
          compact
          title="Enquiries could not be loaded"
          message="The API is offline or busy. Please try again."
          onRetry={() => void query.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="You have not sent any enquiries yet"
          message="Open a property page and send an enquiry. It will appear here so you can track it."
          action={
            <Link to="/properties" className={buttonPrimary}>
              Browse properties
            </Link>
          }
        />
      ) : (
        <>
          <div className="space-y-4">
            {items.map((enquiry) => (
              <article key={enquiry.id} className={`${cardClass} p-5`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      {enquirySourceLabels[enquiry.source]} · {formatDateTime(enquiry.createdAt)}
                    </p>
                    <h3 className="mt-1.5 text-base font-semibold text-navy">
                      {enquiry.property ? (
                        <Link to={`/properties/${enquiry.property.slug}`} className="hover:underline hover:underline-offset-4">
                          {enquiry.property.title}
                        </Link>
                      ) : (
                        'General enquiry'
                      )}
                    </h3>
                  </div>
                  <Badge tone={enquiry.status === 'CONVERTED' ? 'green' : enquiry.status === 'CLOSED' ? 'neutral' : 'gold'}>
                    {enquiryStatusLabels[enquiry.status]}
                  </Badge>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-slate-700">{truncate(enquiry.message, 260)}</p>
              </article>
            ))}
          </div>
          <Pagination pagination={query.data?.pagination ?? null} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}

function FavoritesPanel() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const query = useQuery(favoritesQuery(page, 12));
  const remove = useMutation({
    mutationFn: (propertyId: string) => removeFavorite(propertyId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['account', 'favorites'] });
    },
  });
  const items = query.data?.items ?? [];

  return (
    <div>
      <PanelHeading
        title="Saved properties"
        description="Properties you saved to compare later. Remove any property to keep your shortlist current."
      />

      {remove.isError ? (
        <div className="mb-4">
          <FormAlert>{errorMessage(remove.error, 'Could not remove the property. Please try again.')}</FormAlert>
        </div>
      ) : null}

      {query.isPending ? (
        <PropertyGridSkeleton count={3} />
      ) : query.isError ? (
        <ErrorState
          compact
          title="Saved properties could not be loaded"
          message="The API is offline or busy. Please try again."
          onRetry={() => void query.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="No saved properties yet"
          message="Properties you save will appear here."
          action={
            <Link to="/properties" className={buttonPrimary}>
              Find properties
            </Link>
          }
        />
      ) : (
        <>
          <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((item) => (
              <div key={item.property.id} className="relative">
                <PropertyCard property={item.property} />
                <button
                  type="button"
                  onClick={() => remove.mutate(item.property.id)}
                  disabled={remove.isPending}
                  aria-label={`Remove ${item.property.title} from saved properties`}
                  className="absolute right-3 top-3 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-slate-600 shadow-sm transition-colors hover:border-red-200 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
          <Pagination pagination={query.data?.pagination ?? null} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}

function RecentlyViewedPanel() {
  const query = useQuery(recentlyViewedQuery(8));
  const items = query.data ?? [];

  return (
    <div>
      <PanelHeading
        title="Recently viewed"
        description="The last properties you opened while signed in. Useful when you want to pick up where you left off."
      />

      {query.isPending ? (
        <PropertyGridSkeleton count={3} />
      ) : query.isError ? (
        <ErrorState
          compact
          title="Recently viewed properties could not be loaded"
          message="The API is offline or busy. Please try again."
          onRetry={() => void query.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="No recently viewed properties yet"
          message="Open a property page while signed in and it will appear here."
          action={
            <Link to="/properties" className={buttonPrimary}>
              Browse properties
            </Link>
          }
        />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => (
            <div key={`${item.property.id}-${item.viewedAt}`}>
              <PropertyCard property={item.property} />
              <p className="mt-2 flex items-center gap-1.5 px-1 text-xs text-slate-500">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                Viewed {formatDateTime(item.viewedAt)}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function NotificationsPanel() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const query = useQuery(notificationsQuery(page, 20));
  const markOne = useMutation({
    mutationFn: (id: string) => markNotificationRead(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['account', 'notifications'] });
    },
  });
  const markAll = useMutation({
    mutationFn: () => markAllNotificationsRead(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['account', 'notifications'] });
    },
  });

  const items = query.data?.items ?? [];
  const unread = items.filter((item) => item.readAt === null).length;
  const mutationError = markOne.error ?? markAll.error;

  return (
    <div>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <PanelHeading
          title="Notifications"
          description="Updates about your enquiries, saved properties and account activity."
        />
        <button
          type="button"
          onClick={() => markAll.mutate()}
          disabled={markAll.isPending || unread === 0}
          className={buttonSecondary + ' shrink-0 px-4 py-2.5 text-xs'}
        >
          {markAll.isPending ? 'Marking…' : 'Mark all as read'}
        </button>
      </div>

      {mutationError ? (
        <div className="mb-4">
          <FormAlert>{errorMessage(mutationError, 'Could not update the notification. Please try again.')}</FormAlert>
        </div>
      ) : null}

      {query.isPending ? (
        <LoadingState label="Loading notifications…" />
      ) : query.isError ? (
        <ErrorState
          compact
          title="Notifications could not be loaded"
          message="The API is offline or busy. Please try again."
          onRetry={() => void query.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="No notifications yet"
          message="When there is an update about your enquiry or account, you will see it here."
        />
      ) : (
        <>
          <ul className="space-y-3">
            {items.map((item) => (
              <li
                key={item.id}
                className={`${cardClass} flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between`}
              >
                <div className="flex min-w-0 gap-3">
                  <span
                    className={[
                      'mt-1.5 h-2 w-2 shrink-0 rounded-full',
                      item.readAt === null ? 'bg-gold' : 'bg-slate-300',
                    ].join(' ')}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-navy">{item.title}</h3>
                      {item.readAt === null ? <Badge tone="gold">New</Badge> : null}
                    </div>
                    <p className="mt-1 text-sm leading-relaxed text-slate-600">{item.message}</p>
                    <p className="mt-2 text-xs text-slate-500">{formatDateTime(item.createdAt)}</p>
                  </div>
                </div>
                {item.readAt === null ? (
                  <button
                    type="button"
                    onClick={() => markOne.mutate(item.id)}
                    disabled={markOne.isPending}
                    className="shrink-0 self-start rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-navy transition-colors hover:border-navy/30 disabled:opacity-50"
                  >
                    Mark as read
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
          <Pagination pagination={query.data?.pagination ?? null} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}

export function AccountPage() {
  const { user, refreshUser, logout } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState<TabId>('overview');

  const tabIcons = useMemo<Record<TabId, typeof UserRound>>(
    () => ({
      overview: UserRound,
      enquiries: MessageSquareText,
      favorites: Heart,
      activity: Clock,
      notifications: Bell,
    }),
    [],
  );

  if (!user) {
    return null;
  }

  async function handleSignOut() {
    await logout();
    navigate('/', { replace: true });
  }

  return (
    <>
      <Seo meta={accountMeta} />

      <section className="hero-grid relative overflow-hidden bg-navy text-white">
        <div className="relative mx-auto flex max-w-7xl flex-col gap-5 px-5 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-10">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-light">My account</p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
              Hello, {user.name.split(' ')[0]}
            </h1>
            <p className="mt-2 text-sm text-white/65">
              {user.email}
              {user.phone ? ` · ${user.phone}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="inline-flex shrink-0 items-center justify-center gap-2 self-start rounded-lg border border-white/20 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:border-white/40 hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-light focus-visible:ring-offset-2 focus-visible:ring-offset-navy sm:self-auto"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign out
          </button>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-8 sm:px-8 lg:px-10">
        <div
          role="tablist"
          aria-label="Account sections"
          className="flex gap-2 overflow-x-auto pb-2"
        >
          {TABS.map((item) => {
            const Icon = tabIcons[item.id];
            const selected = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                id={`account-tab-${item.id}`}
                aria-selected={selected}
                aria-controls={`account-panel-${item.id}`}
                onClick={() => setTab(item.id)}
                className={[
                  'inline-flex shrink-0 items-center gap-2 rounded-lg border px-3.5 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2',
                  selected
                    ? 'border-navy bg-navy text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-navy/30 hover:text-navy',
                ].join(' ')}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </div>

        <div
          role="tabpanel"
          id={`account-panel-${tab}`}
          aria-labelledby={`account-tab-${tab}`}
          className="mt-6"
        >
          {tab === 'overview' ? <ProfilePanel user={user} onUpdated={refreshUser} /> : null}
          {tab === 'enquiries' ? <EnquiriesPanel /> : null}
          {tab === 'favorites' ? <FavoritesPanel /> : null}
          {tab === 'activity' ? <RecentlyViewedPanel /> : null}
          {tab === 'notifications' ? <NotificationsPanel /> : null}
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-4 text-sm">
          <Link to="/properties" className="font-semibold text-navy underline-offset-4 hover:underline">
            Browse properties
          </Link>
          <span className="text-slate-300" aria-hidden="true">
            ·
          </span>
          <Link to="/contact" className="font-semibold text-navy underline-offset-4 hover:underline">
            Contact support
          </Link>
          <span className="text-slate-300" aria-hidden="true">
            ·
          </span>
          <Link to="/privacy-policy" className="font-semibold text-navy underline-offset-4 hover:underline">
            Privacy Policy
          </Link>
        </div>
      </section>
    </>
  );
}
