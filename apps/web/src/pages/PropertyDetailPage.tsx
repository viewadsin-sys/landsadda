import type { PropertyDetail } from '@landsadda/shared-types';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  ExternalLink,
  FileText,
  Info,
  MapPin,
  Ruler,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { EnquiryForm } from '../components/enquiry/EnquiryForm';
import { PropertyMedia } from '../components/property/PropertyCard';
import { Seo } from '../components/seo/Seo';
import {
  Badge,
  Breadcrumbs,
  ErrorState,
  LoadingState,
} from '../components/ui/States';
import { appConfig } from '../config/env';
import { recordPropertyView } from '../features/account/api';
import { propertyDetailQuery } from '../features/properties/api';
import {
  approvalTypeLabels,
  categoryLabels,
  facingLabels,
  formatArea,
  formatFullPrice,
  formatPrice,
  listingTypeLabels,
  metaDescription,
} from '../lib/format';
import {
  breadcrumbStructuredData,
  propertyStructuredData,
  type PageMeta,
} from '../lib/seo';
import { buttonPrimary, buttonSecondary, cardClass } from '../lib/styles';
import { ApiError } from '../lib/api-client';
import { NotFoundPage } from './NotFoundPage';

function PropertyGallery({ property }: { property: PropertyDetail }) {
  const images = property.images ?? [];
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    setActiveId(null);
  }, [property.id]);

  const activeImage =
    images.find((image) => image.id === activeId) ??
    property.primaryImage ??
    images[0] ??
    null;

  return (
    <div>
      <div className="group relative aspect-[16/10] overflow-hidden rounded-2xl border border-slate-200 bg-canvas">
        {activeImage ? (
          <img
            src={activeImage.url}
            alt={activeImage.altText ?? property.title}
            className="h-full w-full object-cover"
          />
        ) : (
          <PropertyMedia property={property} />
        )}
        {activeImage?.caption ? (
          <p className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-navy/85 to-transparent px-4 pb-3 pt-8 text-xs text-white/90">
            {activeImage.caption}
          </p>
        ) : null}
      </div>

      {images.length > 1 ? (
        <div className="mt-3 grid grid-cols-4 gap-3 sm:grid-cols-6" role="list" aria-label="Property images">
          {images.map((image) => {
            const selected = activeImage?.id === image.id;
            return (
              <button
                key={image.id}
                type="button"
                role="listitem"
                onClick={() => setActiveId(image.id)}
                aria-label={`Show image: ${image.altText ?? image.caption ?? property.title}`}
                aria-pressed={selected}
                className={[
                  'aspect-[4/3] overflow-hidden rounded-lg border-2 bg-canvas transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2',
                  selected ? 'border-gold' : 'border-transparent hover:border-navy/20',
                ].join(' ')}
              >
                <img src={image.url} alt="" loading="lazy" className="h-full w-full object-cover" />
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

function FactRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-200/80 bg-canvas px-4 py-3">
      <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-1 text-sm font-semibold text-navy">{value}</dd>
    </div>
  );
}

function PropertyContent({ property }: { property: PropertyDetail }) {
  const propertyPath = `/properties/${property.slug}`;

  const meta = useMemo<PageMeta>(() => {
    const description =
      property.seoDescription?.trim() ||
      metaDescription(
        property.description ||
          `${property.propertyType.name} ${listingTypeLabels[property.listingType].toLowerCase()} in ${property.location.name}. ${formatArea(property.area, property.areaUnit)} at ${formatPrice(property.price)}.`,
      );

    return {
      title: property.seoTitle?.trim() || `${property.title} | LANDSADDA`,
      description,
      path: propertyPath,
      image: property.primaryImage?.url ?? null,
      jsonLd: [
        breadcrumbStructuredData(
          [
            { name: 'Home', path: '/' },
            { name: 'Properties', path: '/properties' },
            { name: property.location.name, path: `/properties?location=${property.location.slug}` },
            { name: property.title, path: propertyPath },
          ],
          appConfig.siteUrl,
        ),
        propertyStructuredData(property, appConfig.siteUrl),
      ],
    };
  }, [property, propertyPath]);

  const propertyId = property.id;

  useEffect(() => {
    if (!propertyId) return;
    // Record the view after render so the API call does not block the page.
    const timer = window.setTimeout(() => {
      void recordPropertyView(propertyId).catch(() => undefined);
    }, 900);
    return () => window.clearTimeout(timer);
  }, [propertyId]);

  const mapUrl =
    property.latitude !== null && property.longitude !== null
      ? `https://www.google.com/maps/search/?api=1&query=${property.latitude},${property.longitude}`
      : null;

  const defaultMessage = `I am interested in "${property.title}" in ${property.location.name}. Please share more details and a suitable time for a site visit.`;

  return (
    <>
      <Seo meta={meta} />

      <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 lg:px-10">
        <Breadcrumbs
          items={[
            { label: 'Home', href: '/' },
            { label: 'Properties', href: '/properties' },
            { label: property.location.name, href: `/properties?location=${property.location.slug}` },
            { label: property.title },
          ]}
        />

        <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
          <div className="min-w-0">
            <PropertyGallery property={property} />

            <div className="mt-7">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="navy">{categoryLabels[property.category]}</Badge>
                <Badge tone="gold">{listingTypeLabels[property.listingType]}</Badge>
                {property.isFeatured ? <Badge tone="green">Featured</Badge> : null}
                <Badge>{approvalTypeLabels[property.approvalType]}</Badge>
              </div>

              <h1 className="mt-3 text-2xl font-semibold tracking-tight text-navy sm:text-3xl lg:text-4xl">
                {property.title}
              </h1>

              <p className="mt-3 flex items-start gap-2 text-sm text-slate-600 sm:text-base">
                <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-gold" aria-hidden="true" />
                <span>
                  {property.address}, {property.location.name}, Telangana
                </span>
              </p>

              <div className="mt-5 flex flex-wrap items-end gap-x-4 gap-y-1 rounded-2xl border border-slate-200/80 bg-white px-5 py-4">
                <p className="text-3xl font-semibold tracking-tight text-navy">
                  {formatPrice(property.price)}
                  {property.listingType === 'RENT' ? (
                    <span className="text-sm font-medium text-slate-500"> / month</span>
                  ) : null}
                </p>
                <p className="text-sm text-slate-500">{formatFullPrice(property.price)}</p>
                {property.pricePerSqYard ? (
                  <p className="ml-auto text-sm font-medium text-slate-600">
                    {formatPrice(property.pricePerSqYard)} per sq yd
                  </p>
                ) : null}
              </div>
            </div>

            <section className="mt-8" aria-labelledby="property-facts-heading">
              <h2 id="property-facts-heading" className="text-lg font-semibold text-navy">
                Key facts
              </h2>
              <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                <FactRow label="Property type" value={property.propertyType.name} />
                <FactRow label="Area" value={formatArea(property.area, property.areaUnit)} />
                <FactRow label="Approval" value={approvalTypeLabels[property.approvalType]} />
                {property.facing ? <FactRow label="Facing" value={facingLabels[property.facing]} /> : null}
                {property.reraNumber ? <FactRow label="RERA number" value={property.reraNumber} /> : null}
                <FactRow
                  label="Listed on"
                  value={
                    property.publishedAt
                      ? new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(property.publishedAt))
                      : 'Recently'
                  }
                />
              </dl>
            </section>

            <section className="mt-8" aria-labelledby="property-description-heading">
              <h2 id="property-description-heading" className="text-lg font-semibold text-navy">
                About this property
              </h2>
              <div className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700 sm:text-base">
                {property.description || 'The seller has not added a description for this property yet.'}
              </div>
            </section>

            {property.amenities.length > 0 ? (
              <section className="mt-8" aria-labelledby="property-amenities-heading">
                <h2 id="property-amenities-heading" className="text-lg font-semibold text-navy">
                  Amenities and features
                </h2>
                <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {property.amenities.map((amenity) => (
                    <li
                      key={amenity.id}
                      className="flex items-center gap-2 rounded-xl border border-slate-200/80 bg-white px-3.5 py-2.5 text-sm text-slate-700"
                    >
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
                      {amenity.name}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {property.specifications.length > 0 ? (
              <section className="mt-8" aria-labelledby="property-specs-heading">
                <h2 id="property-specs-heading" className="text-lg font-semibold text-navy">
                  Specifications
                </h2>
                <dl className="mt-4 divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
                  {property.specifications.map((spec) => (
                    <div key={spec.id} className="grid gap-1 px-5 py-3.5 sm:grid-cols-[220px_1fr] sm:gap-4">
                      <dt className="text-sm font-medium text-slate-500">{spec.name}</dt>
                      <dd className="text-sm font-medium text-navy">{spec.value}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            ) : null}

            <section className="mt-8" aria-labelledby="property-location-heading">
              <h2 id="property-location-heading" className="text-lg font-semibold text-navy">
                Location
              </h2>
              <div className={`${cardClass} mt-4 p-5`}>
                <p className="flex items-start gap-2 text-sm leading-relaxed text-slate-700">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
                  <span>
                    {property.address}, {property.location.name}, Telangana, India
                  </span>
                </p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <Link
                    to={`/properties?location=${property.location.slug}`}
                    className={buttonSecondary + ' px-4 py-2 text-xs'}
                  >
                    More in {property.location.name}
                  </Link>
                  {mapUrl ? (
                    <a
                      href={mapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={buttonSecondary + ' px-4 py-2 text-xs'}
                    >
                      Open in Google Maps
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  ) : null}
                </div>
              </div>
            </section>

            {property.developer ? (
              <section className="mt-8" aria-labelledby="property-developer-heading">
                <h2 id="property-developer-heading" className="text-lg font-semibold text-navy">
                  Developer
                </h2>
                <Link
                  to={`/developers/${property.developer.slug}`}
                  className={`${cardClass} mt-4 flex items-center justify-between gap-4 p-5 transition-colors hover:border-navy/20`}
                >
                  <span className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy text-gold-light">
                      <Building2 className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span>
                      <span className="block text-sm font-semibold text-navy">{property.developer.name}</span>
                      <span className="mt-0.5 block text-xs text-slate-500">View developer profile</span>
                    </span>
                  </span>
                  <ExternalLink className="h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
                </Link>
              </section>
            ) : null}

            {property.videoUrl ? (
              <section className="mt-8">
                <a
                  href={property.videoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonSecondary}
                >
                  <FileText className="h-4 w-4" aria-hidden="true" />
                  Watch property video
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </section>
            ) : null}

            <div className="mt-10">
              <Link to="/properties" className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy hover:underline">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back to all properties
              </Link>
            </div>
          </div>

          <aside className="space-y-5 lg:sticky lg:top-24">
            <div className={`${cardClass} p-5`}>
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <Info className="h-4 w-4 text-gold" aria-hidden="true" />
                Quick summary
              </div>
              <dl className="mt-4 space-y-2.5 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-slate-500">Price</dt>
                  <dd className="font-semibold text-navy">{formatPrice(property.price)}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="flex items-center gap-1.5 text-slate-500">
                    <Ruler className="h-3.5 w-3.5" aria-hidden="true" />
                    Area
                  </dt>
                  <dd className="font-semibold text-navy">{formatArea(property.area, property.areaUnit)}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-slate-500">Approval</dt>
                  <dd className="font-semibold text-navy">{approvalTypeLabels[property.approvalType]}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-slate-500">Location</dt>
                  <dd className="text-right font-semibold text-navy">{property.location.name}</dd>
                </div>
              </dl>
              <p className="mt-4 border-t border-slate-100 pt-3 text-xs leading-relaxed text-slate-500">
                Always verify approvals, title documents and site boundaries before you pay any amount.
              </p>
            </div>

            <EnquiryForm
              propertyId={property.id}
              propertyReference={property.slug}
              source="PROPERTY_PAGE"
              defaultMessage={defaultMessage}
              title="Enquire about this property"
              description="Send your details to the team handling this listing. They will contact you with more information and site visit options."
            />
          </aside>
        </div>
      </div>
    </>
  );
}

export function PropertyDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const query = useQuery({
    ...propertyDetailQuery(slug ?? ''),
    enabled: Boolean(slug),
  });

  if (!slug) {
    return <NotFoundPage title="Property not found" message="This listing may have been removed or the link is incomplete." />;
  }

  if (query.isPending) {
    return (
      <>
        <Seo
          meta={{
            title: 'Loading property | LANDSADDA',
            description: 'Property details on LANDSADDA.',
            path: `/properties/${slug}`,
            robots: 'noindex,follow',
          }}
        />
        <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 lg:px-10">
          <LoadingState label="Loading property details…" />
        </div>
      </>
    );
  }

  if (query.isError) {
    const notFound = query.error instanceof ApiError && query.error.status === 404;

    if (notFound) {
      return (
        <NotFoundPage
          title="Property not found"
          message="This listing may have been sold, rented, removed or is no longer public. Browse current properties to find something similar."
        />
      );
    }

    return (
      <>
        <Seo
          meta={{
            title: 'Property unavailable | LANDSADDA',
            description: 'The property details could not be loaded.',
            path: `/properties/${slug}`,
            robots: 'noindex,follow',
          }}
        />
        <div className="mx-auto max-w-3xl px-5 py-14 sm:px-8 lg:px-10">
          <ErrorState
            title="Property details could not be loaded"
            message="The property API is offline or busy. Please try again in a moment."
            onRetry={() => void query.refetch()}
          />
          <div className="mt-6 text-center">
            <Link to="/properties" className={buttonPrimary}>
              Back to properties
            </Link>
          </div>
        </div>
      </>
    );
  }

  return <PropertyContent property={query.data} />;
}
