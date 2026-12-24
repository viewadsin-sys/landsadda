import type { PropertySummary } from '@landsadda/shared-types';
import { MapPin, Ruler, ScanSearch } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  categoryLabels,
  formatArea,
  formatPrice,
  listingTypeLabels,
} from '../../lib/format';

export function PropertyMedia({
  property,
  className = '',
}: {
  property: PropertySummary;
  className?: string;
}) {
  if (property.primaryImage?.url) {
    return (
      <img
        src={property.primaryImage.url}
        alt={property.primaryImage.altText ?? property.title}
        loading="lazy"
        className={`h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 ${className}`}
      />
    );
  }

  return (
    <div
      className={`hero-grid relative flex h-full w-full items-center justify-center bg-gradient-to-br from-navy via-navy-800 to-navy-900 ${className}`}
      aria-hidden="true"
    >
      <div className="flex flex-col items-center gap-2 px-4 text-center text-white/70">
        <ScanSearch className="h-7 w-7 text-gold-light" />
        <span className="text-[11px] font-semibold uppercase tracking-[0.18em]">
          {categoryLabels[property.category]}
        </span>
      </div>
    </div>
  );
}

export function PropertyCard({ property }: { property: PropertySummary }) {
  const href = `/properties/${property.slug}`;

  return (
    <article className="group overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-navy/20 hover:shadow-md">
      <Link to={href} className="flex h-full flex-col focus-visible:outline-none">
        <div className="relative aspect-[16/10] overflow-hidden bg-canvas">
          <PropertyMedia property={property} />

          <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
            <span className="rounded-full bg-navy/90 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-white backdrop-blur-sm">
              {listingTypeLabels[property.listingType]}
            </span>
            {property.isFeatured ? (
              <span className="rounded-full bg-gold px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-navy">
                Featured
              </span>
            ) : null}
          </div>

          <span className="absolute bottom-3 left-3 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-navy backdrop-blur-sm">
            {property.propertyType.name}
          </span>
        </div>

        <div className="flex flex-1 flex-col p-5">
          <p className="text-lg font-semibold tracking-tight text-navy">
            {formatPrice(property.price)}
            {property.listingType === 'RENT' ? <span className="text-xs font-medium text-slate-500"> / month</span> : null}
          </p>

          <h3 className="mt-1.5 line-clamp-2 text-[15px] font-semibold leading-snug text-ink transition-colors group-hover:text-navy">
            {property.title}
          </h3>

          <p className="mt-2 flex items-start gap-1.5 text-sm text-slate-600">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
            <span className="line-clamp-1">
              {property.location.name}
              <span className="text-slate-400"> · {property.address}</span>
            </span>
          </p>

          <div className="mt-auto flex items-center justify-between gap-3 border-t border-slate-100 pt-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Ruler className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              {formatArea(property.area, property.areaUnit)}
            </span>
            {property.pricePerSqYard ? (
              <span className="font-medium">{formatPrice(property.pricePerSqYard)}/sq yd</span>
            ) : null}
          </div>
        </div>
      </Link>
    </article>
  );
}

export function PropertyCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm" aria-hidden="true">
      <div className="aspect-[16/10] animate-pulse bg-slate-200" />
      <div className="space-y-3 p-5">
        <div className="h-5 w-24 animate-pulse rounded bg-slate-200" />
        <div className="h-4 w-full animate-pulse rounded bg-slate-200" />
        <div className="h-4 w-2/3 animate-pulse rounded bg-slate-200" />
        <div className="h-4 w-1/2 animate-pulse rounded bg-slate-100" />
      </div>
    </div>
  );
}

export function PropertyGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: count }, (_, index) => (
        <PropertyCardSkeleton key={index} />
      ))}
    </div>
  );
}
