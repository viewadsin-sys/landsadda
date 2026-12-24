import type { DeveloperDetail, DeveloperSummary, LocationSummary } from '@landsadda/shared-types';
import { Building2, ExternalLink, MapPin, MapPinned, Phone } from 'lucide-react';
import { Link } from 'react-router-dom';
import { locationTypeLabels, truncate } from '../../lib/format';

export function LocationCard({ location }: { location: LocationSummary }) {
  return (
    <Link
      to={`/locations/${location.slug}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-navy/20 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2"
    >
      <div className="relative aspect-[16/9] overflow-hidden bg-canvas">
        {location.featuredImageUrl ? (
          <img
            src={location.featuredImageUrl}
            alt={location.name}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="hero-grid flex h-full w-full items-center justify-center bg-gradient-to-br from-navy via-navy-800 to-navy-900">
            <MapPinned className="h-9 w-9 text-gold-light" aria-hidden="true" />
          </div>
        )}
        <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-navy backdrop-blur-sm">
          {locationTypeLabels[location.type]}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-base font-semibold text-navy transition-colors group-hover:text-navy-800">
          {location.name}
        </h3>
        <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600">
          {location.description ? truncate(location.description, 120) : `Explore listed properties in ${location.name}.`}
        </p>
        <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-navy">
          <MapPin className="h-4 w-4 text-gold" aria-hidden="true" />
          View properties
        </span>
      </div>
    </Link>
  );
}

export function DeveloperCard({ developer }: { developer: DeveloperSummary | DeveloperDetail }) {
  const publishedCount =
    'publishedPropertyCount' in developer ? developer.publishedPropertyCount : null;

  return (
    <article className="group flex h-full flex-col rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-navy/20 hover:shadow-md">
      <div className="flex items-start gap-4">
        {developer.logoUrl ? (
          <img
            src={developer.logoUrl}
            alt={`${developer.name} logo`}
            loading="lazy"
            className="h-14 w-14 shrink-0 rounded-xl border border-slate-200 bg-white object-contain p-1.5"
          />
        ) : (
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-gold/40 bg-navy text-lg font-semibold text-gold-light">
            {developer.name.slice(0, 1).toUpperCase()}
          </span>
        )}
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-navy">{developer.name}</h3>
          <p className="mt-1 text-xs text-slate-500">
            {[developer.headquarters, developer.foundedYear ? `Since ${developer.foundedYear}` : null]
              .filter(Boolean)
              .join(' · ') || 'Property developer in Telangana'}
          </p>
        </div>
      </div>

      <p className="mt-4 flex-1 text-sm leading-relaxed text-slate-600">
        {developer.description
          ? truncate(developer.description, 160)
          : `Explore projects and listed properties by ${developer.name}.`}
      </p>

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <span className="text-xs font-medium text-slate-500">
          {publishedCount !== null
            ? `${publishedCount} published ${publishedCount === 1 ? 'property' : 'properties'}`
            : 'View developer profile'}
        </span>
        <Link
          to={`/developers/${developer.slug}`}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy hover:text-navy-800 focus-visible:rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2"
        >
          View profile
          <ExternalLink className="h-3.5 w-3.5 text-gold" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}

export function DeveloperContactLinks({
  websiteUrl,
  email,
  phone,
}: {
  websiteUrl: string | null;
  email: string | null;
  phone: string | null;
}) {
  const safeWebsite = websiteUrl && /^https?:\/\//i.test(websiteUrl) ? websiteUrl : null;

  return (
    <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-600">
      {safeWebsite ? (
        <a
          href={safeWebsite}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 font-medium text-navy hover:underline"
        >
          <Building2 className="h-4 w-4 text-gold" aria-hidden="true" />
          Website
        </a>
      ) : null}
      {email ? (
        <a href={`mailto:${email}`} className="inline-flex items-center gap-1.5 font-medium text-navy hover:underline">
          {email}
        </a>
      ) : null}
      {phone ? (
        <a href={`tel:${phone}`} className="inline-flex items-center gap-1.5 font-medium text-navy hover:underline">
          <Phone className="h-4 w-4 text-gold" aria-hidden="true" />
          {phone}
        </a>
      ) : null}
    </div>
  );
}
