import type {
  ApprovalTypeValue,
  FacingValue,
  FilterOption,
  ListingTypeValue,
  LocationSuggestion,
  PropertyCategoryValue,
  PropertySuggestion,
  PropertySortValue,
  SearchAutocompleteResult,
  SearchFilterOptions,
} from '@landsadda/shared-types';
import type { LocationRecord } from '../locations/locations.types';
import type { PropertyRecord } from '../properties/properties.types';
import type { SearchService, SearchServiceOptions } from './search.types';

const CATEGORY_OPTIONS: FilterOption<PropertyCategoryValue>[] = [
  { value: 'OPEN_PLOTS', label: 'Open Plots' },
  { value: 'VILLA_PLOTS', label: 'Villa Plots' },
  { value: 'VILLAS', label: 'Villas' },
  { value: 'APARTMENTS', label: 'Apartments' },
  { value: 'COMMERCIAL_PROPERTIES', label: 'Commercial Properties' },
  { value: 'AGRICULTURAL_LAND', label: 'Agricultural Land' },
];

const LISTING_TYPE_OPTIONS: FilterOption<ListingTypeValue>[] = [
  { value: 'SALE', label: 'For Sale' },
  { value: 'RENT', label: 'For Rent' },
];

const FACING_OPTIONS: FilterOption<FacingValue>[] = [
  { value: 'EAST', label: 'East' },
  { value: 'WEST', label: 'West' },
  { value: 'NORTH', label: 'North' },
  { value: 'SOUTH', label: 'South' },
  { value: 'NORTH_EAST', label: 'North East' },
  { value: 'NORTH_WEST', label: 'North West' },
  { value: 'SOUTH_EAST', label: 'South East' },
  { value: 'SOUTH_WEST', label: 'South West' },
];

const APPROVAL_TYPE_OPTIONS: FilterOption<ApprovalTypeValue>[] = [
  { value: 'HMDA', label: 'HMDA Approved' },
  { value: 'DTCP', label: 'DTCP Approved' },
  { value: 'RERA', label: 'RERA Registered' },
  { value: 'OTHER', label: 'Other Approval' },
  { value: 'NOT_SPECIFIED', label: 'Not Specified' },
];

const SORT_OPTIONS: FilterOption<PropertySortValue>[] = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'area_asc', label: 'Area: small to large' },
  { value: 'area_desc', label: 'Area: large to small' },
  { value: 'price_per_sq_yard_asc', label: 'Price per sq yd: low to high' },
  { value: 'price_per_sq_yard_desc', label: 'Price per sq yd: high to low' },
];

function locationScore(name: string, slug: string, needle: string): number | null {
  const lowerName = name.toLowerCase();

  if (lowerName === needle) return 0;
  if (lowerName.startsWith(needle)) return 1;
  if (lowerName.split(/\s+/).some((word) => word.startsWith(needle))) return 2;
  if (lowerName.includes(needle)) return 3;

  const slugNeedle = needle.replace(/\s+/g, '-');
  if (slug.includes(slugNeedle)) return 4;

  return null;
}

function locationPath(record: LocationRecord, byId: Map<string, LocationRecord>): string {
  const names: string[] = [];
  const seen = new Set<string>();
  let current: LocationRecord | undefined = record;

  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    names.push(current.name);
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }

  return names.reverse().join(' > ');
}

function primaryImageUrl(property: PropertyRecord): string | null {
  const image = property.images.find((item) => item.isPrimary) ?? property.images[0];
  return image?.url ?? null;
}

function toPropertySuggestion(property: PropertyRecord): PropertySuggestion {
  return {
    id: property.id,
    title: property.title,
    slug: property.slug,
    price: property.price,
    listingType: property.listingType,
    category: property.category,
    location: property.location,
    primaryImageUrl: primaryImageUrl(property),
  };
}

export function createSearchService(options: SearchServiceOptions): SearchService {
  const { propertyRepository, locationRepository } = options;

  return {
    async autocomplete(query): Promise<SearchAutocompleteResult> {
      const text = query.q.trim();
      const needle = text.toLowerCase();
      const [allLocations, propertyPage] = await Promise.all([
        locationRepository.listAllNonDeleted(),
        propertyRepository.listProperties({
          q: text,
          status: 'PUBLISHED',
          sort: 'newest',
          page: 1,
          limit: query.limit,
        }),
      ]);

      const byId = new Map(allLocations.map((location) => [location.id, location]));
      const locations: LocationSuggestion[] = allLocations
        .filter((location) => location.isActive)
        .map((location) => ({
          location,
          score: locationScore(location.name, location.slug, needle),
        }))
        .filter((item): item is { location: LocationRecord; score: number } => item.score !== null)
        .sort(
          (left, right) =>
            left.score - right.score || left.location.name.localeCompare(right.location.name),
        )
        .slice(0, query.limit)
        .map(({ location }) => ({
          id: location.id,
          name: location.name,
          slug: location.slug,
          type: location.type,
          path: locationPath(location, byId),
        }));

      return {
        query: text,
        locations,
        properties: propertyPage.items.map(toPropertySuggestion),
      };
    },

    async getFilters(): Promise<SearchFilterOptions> {
      const [propertyTypes, amenities, allLocations, ranges] = await Promise.all([
        propertyRepository.listPropertyTypes(),
        propertyRepository.listAmenities(),
        locationRepository.listAllNonDeleted(),
        propertyRepository.getPublishedRanges(),
      ]);

      return {
        categories: CATEGORY_OPTIONS,
        listingTypes: LISTING_TYPE_OPTIONS,
        facings: FACING_OPTIONS,
        approvalTypes: APPROVAL_TYPE_OPTIONS,
        sortOptions: SORT_OPTIONS,
        propertyTypes: propertyTypes.map((type) => ({
          id: type.id,
          name: type.name,
          slug: type.slug,
          category: type.category,
        })),
        locations: allLocations
          .filter((location) => location.isActive)
          .sort((left, right) => left.name.localeCompare(right.name))
          .map((location) => ({
            id: location.id,
            name: location.name,
            slug: location.slug,
            type: location.type,
            parentId: location.parentId,
          })),
        amenities: amenities.map((amenity) => ({
          id: amenity.id,
          name: amenity.name,
          slug: amenity.slug,
          icon: amenity.icon,
          category: amenity.category,
        })),
        priceRange: ranges ? { min: ranges.minPrice, max: ranges.maxPrice } : null,
        areaRange: ranges ? { min: ranges.minArea, max: ranges.maxArea } : null,
      };
    },
  };
}
