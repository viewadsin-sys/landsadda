import type {
  ApprovalTypeValue,
  FacingValue,
  ListingTypeValue,
  PropertyCategoryValue,
  PropertySortValue,
} from '@landsadda/shared-types';
import { SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { PropertySearchParams } from '../../features/properties/api';
import { filterOptionsQuery } from '../../features/search/api';
import {
  approvalTypeLabels,
  categoryLabels,
  facingLabels,
  listingTypeLabels,
} from '../../lib/format';
import { buttonPrimary, buttonSecondary, fieldErrorClass, inputClass, labelClass } from '../../lib/styles';

interface FilterDraft {
  q: string;
  category: string;
  listingType: string;
  location: string;
  minPrice: string;
  maxPrice: string;
  minArea: string;
  maxArea: string;
  facing: string;
  approvalType: string;
  featured: boolean;
  sort: string;
}

function draftFromFilters(filters: PropertySearchParams): FilterDraft {
  return {
    q: filters.q ?? '',
    category: filters.category ?? '',
    listingType: filters.listingType ?? '',
    location: filters.location ?? '',
    minPrice: filters.minPrice !== undefined ? String(filters.minPrice) : '',
    maxPrice: filters.maxPrice !== undefined ? String(filters.maxPrice) : '',
    minArea: filters.minArea !== undefined ? String(filters.minArea) : '',
    maxArea: filters.maxArea !== undefined ? String(filters.maxArea) : '',
    facing: filters.facing ?? '',
    approvalType: filters.approvalType ?? '',
    featured: filters.featured === true,
    sort: filters.sort ?? 'newest',
  };
}

function toNumber(value: string): number | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
}

const SORT_OPTIONS: Array<{ value: PropertySortValue; label: string }> = [
  { value: 'newest', label: 'Newest first' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'area_asc', label: 'Area: small to large' },
  { value: 'area_desc', label: 'Area: large to small' },
  { value: 'price_per_sq_yard_asc', label: 'Price per sq yd: low to high' },
  { value: 'price_per_sq_yard_desc', label: 'Price per sq yd: high to low' },
];

export function PropertyFilters({
  filters,
  onChange,
  onReset,
}: {
  filters: PropertySearchParams;
  onChange: (next: PropertySearchParams) => void;
  onReset: () => void;
}) {
  const filterOptions = useQuery(filterOptionsQuery());
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<FilterDraft>(() => draftFromFilters(filters));
  const [error, setError] = useState<string | null>(null);
  const visibleKey = JSON.stringify({
    q: filters.q ?? '',
    category: filters.category ?? '',
    listingType: filters.listingType ?? '',
    location: filters.location ?? '',
    minPrice: filters.minPrice ?? '',
    maxPrice: filters.maxPrice ?? '',
    minArea: filters.minArea ?? '',
    maxArea: filters.maxArea ?? '',
    facing: filters.facing ?? '',
    approvalType: filters.approvalType ?? '',
    featured: filters.featured === true,
    sort: filters.sort ?? 'newest',
  });

  useEffect(() => {
    setDraft(draftFromFilters(filters));
    // Only sync when the visible filter values change (for example on back/forward).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibleKey]);

  function update<K extends keyof FilterDraft>(key: K, value: FilterDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const minPrice = toNumber(draft.minPrice);
    const maxPrice = toNumber(draft.maxPrice);
    const minArea = toNumber(draft.minArea);
    const maxArea = toNumber(draft.maxArea);

    if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
      setError('Maximum price must be greater than or equal to the minimum price.');
      return;
    }

    if (minArea !== undefined && maxArea !== undefined && minArea > maxArea) {
      setError('Maximum area must be greater than or equal to the minimum area.');
      return;
    }

    const next: PropertySearchParams = {
      // Keep filters that have no control in this panel, such as developer or amenities.
      developer: filters.developer,
      amenities: filters.amenities,
      type: filters.type,
      propertyTypeId: filters.propertyTypeId,
      locationId: filters.locationId,
    };

    if (draft.q.trim()) next.q = draft.q.trim();
    if (draft.category) next.category = draft.category as PropertyCategoryValue;
    if (draft.listingType) next.listingType = draft.listingType as ListingTypeValue;
    if (draft.location) next.location = draft.location;
    if (minPrice !== undefined) next.minPrice = minPrice;
    if (maxPrice !== undefined) next.maxPrice = maxPrice;
    if (minArea !== undefined) next.minArea = minArea;
    if (maxArea !== undefined) next.maxArea = maxArea;
    if (draft.facing) next.facing = draft.facing as FacingValue;
    if (draft.approvalType) next.approvalType = draft.approvalType as ApprovalTypeValue;
    if (draft.featured) next.featured = true;
    if (draft.sort && draft.sort !== 'newest') next.sort = draft.sort as PropertySortValue;

    // A slug location replaces a UUID location, and the schema allows only one.
    if (next.location) delete next.locationId;

    onChange(next);
    setOpen(false);
  }

  function handleReset() {
    setError(null);
    setDraft(draftFromFilters({}));
    onReset();
  }

  const data = filterOptions.data;
  const categoryOptions = data?.categories ?? (Object.keys(categoryLabels) as PropertyCategoryValue[]).map((value) => ({
    value,
    label: categoryLabels[value],
  }));
  const listingOptions = data?.listingTypes ?? (Object.keys(listingTypeLabels) as ListingTypeValue[]).map((value) => ({
    value,
    label: listingTypeLabels[value],
  }));
  const facingOptions = data?.facings ?? (Object.keys(facingLabels) as FacingValue[]).map((value) => ({
    value,
    label: facingLabels[value],
  }));
  const approvalOptions = data?.approvalTypes ?? (Object.keys(approvalTypeLabels) as ApprovalTypeValue[]).map((value) => ({
    value,
    label: approvalTypeLabels[value],
  }));
  const sortOptions = data?.sortOptions ?? SORT_OPTIONS;
  const locations = data?.locations ?? [];

  return (
    <div className="lg:sticky lg:top-24">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="property-filters"
        className={buttonSecondary + ' w-full lg:hidden'}
      >
        <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
        {open ? 'Hide filters' : 'Show filters'}
      </button>

      <form
        id="property-filters"
        onSubmit={handleSubmit}
        noValidate
        className={`${open ? 'block' : 'hidden'} mt-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm lg:mt-0 lg:block`}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-navy">Filter properties</h2>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-navy focus-visible:rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            Reset all
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <div>
            <label htmlFor="filter-q" className={labelClass}>
              Keyword
            </label>
            <input
              id="filter-q"
              type="search"
              value={draft.q}
              onChange={(event) => update('q', event.target.value)}
              placeholder="Title, project or area"
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="filter-category" className={labelClass}>
              Category
            </label>
            <select
              id="filter-category"
              value={draft.category}
              onChange={(event) => update('category', event.target.value)}
              className={inputClass}
            >
              <option value="">All categories</option>
              {categoryOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-listing" className={labelClass}>
              Listing type
            </label>
            <select
              id="filter-listing"
              value={draft.listingType}
              onChange={(event) => update('listingType', event.target.value)}
              className={inputClass}
            >
              <option value="">Sale and rent</option>
              {listingOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-location" className={labelClass}>
              Location
            </label>
            <select
              id="filter-location"
              value={draft.location}
              onChange={(event) => update('location', event.target.value)}
              className={inputClass}
            >
              <option value="">All locations</option>
              {locations.map((option) => (
                <option key={option.id} value={option.slug}>
                  {option.name}
                </option>
              ))}
            </select>
          </div>

          <fieldset>
            <legend className={labelClass}>Price range (₹)</legend>
            <div className="grid grid-cols-2 gap-2">
              <label className="sr-only" htmlFor="filter-min-price">
                Minimum price
              </label>
              <input
                id="filter-min-price"
                type="number"
                inputMode="numeric"
                min={0}
                step={1000}
                value={draft.minPrice}
                onChange={(event) => update('minPrice', event.target.value)}
                placeholder="Min"
                className={inputClass}
              />
              <label className="sr-only" htmlFor="filter-max-price">
                Maximum price
              </label>
              <input
                id="filter-max-price"
                type="number"
                inputMode="numeric"
                min={0}
                step={1000}
                value={draft.maxPrice}
                onChange={(event) => update('maxPrice', event.target.value)}
                placeholder="Max"
                className={inputClass}
              />
            </div>
          </fieldset>

          <fieldset>
            <legend className={labelClass}>Area range</legend>
            <div className="grid grid-cols-2 gap-2">
              <label className="sr-only" htmlFor="filter-min-area">
                Minimum area
              </label>
              <input
                id="filter-min-area"
                type="number"
                inputMode="decimal"
                min={0}
                value={draft.minArea}
                onChange={(event) => update('minArea', event.target.value)}
                placeholder="Min"
                className={inputClass}
              />
              <label className="sr-only" htmlFor="filter-max-area">
                Maximum area
              </label>
              <input
                id="filter-max-area"
                type="number"
                inputMode="decimal"
                min={0}
                value={draft.maxArea}
                onChange={(event) => update('maxArea', event.target.value)}
                placeholder="Max"
                className={inputClass}
              />
            </div>
          </fieldset>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="filter-facing" className={labelClass}>
                Facing
              </label>
              <select
                id="filter-facing"
                value={draft.facing}
                onChange={(event) => update('facing', event.target.value)}
                className={inputClass}
              >
                <option value="">Any</option>
                {facingOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="filter-approval" className={labelClass}>
                Approval
              </label>
              <select
                id="filter-approval"
                value={draft.approvalType}
                onChange={(event) => update('approvalType', event.target.value)}
                className={inputClass}
              >
                <option value="">Any</option>
                {approvalOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="filter-sort" className={labelClass}>
              Sort by
            </label>
            <select
              id="filter-sort"
              value={draft.sort}
              onChange={(event) => update('sort', event.target.value)}
              className={inputClass}
            >
              {sortOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={draft.featured}
              onChange={(event) => update('featured', event.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-navy focus:ring-gold"
            />
            Featured properties only
          </label>

          {error ? (
            <p role="alert" className={fieldErrorClass}>
              {error}
            </p>
          ) : null}

          <button type="submit" className={buttonPrimary + ' w-full'}>
            Apply filters
          </button>
        </div>
      </form>
    </div>
  );
}
