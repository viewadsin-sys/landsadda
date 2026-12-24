import { describe, expect, it } from 'vitest';
import {
  buildPropertyListPath,
  parsePropertySearch,
  propertySearchHref,
  propertySearchQuery,
} from '../src/features/properties/api';

describe('property search URL helpers', () => {
  it('parses valid query parameters and coerces numbers and booleans', () => {
    const parsed = parsePropertySearch(
      '?category=OPEN_PLOTS&listingType=SALE&location=shadnagar&minPrice=2000000&maxPrice=5000000&facing=EAST&approvalType=HMDA&featured=true&sort=price_asc&page=2&limit=24&q=gated',
    );

    expect(parsed).toEqual({
      category: 'OPEN_PLOTS',
      listingType: 'SALE',
      location: 'shadnagar',
      minPrice: 2000000,
      maxPrice: 5000000,
      facing: 'EAST',
      approvalType: 'HMDA',
      featured: true,
      sort: 'price_asc',
      page: 2,
      limit: 24,
      q: 'gated',
    });
  });

  it('accepts comma-separated and repeated amenities values', () => {
    expect(parsePropertySearch('?amenities=gated-community,water-supply').amenities).toEqual([
      'gated-community',
      'water-supply',
    ]);
    expect(parsePropertySearch('?amenities=gated-community&amenities=gated-community&amenities=park').amenities).toEqual([
      'gated-community',
      'park',
    ]);
  });

  it('drops invalid values without crashing', () => {
    expect(parsePropertySearch('?category=SPACESHIP&minPrice=abc&page=0&unknown=value')).toEqual({});
    expect(parsePropertySearch('?type=open-plots&propertyTypeId=not-a-uuid')).toEqual({});
    expect(parsePropertySearch('?minPrice=500&maxPrice=100')).toEqual({});
    expect(parsePropertySearch('')).toEqual({});
  });

  it('builds stable query strings without defaults', () => {
    expect(propertySearchQuery({ sort: 'newest', page: 1, limit: 12 })).toBe('');
    expect(
      propertySearchQuery({
        category: 'VILLA_PLOTS',
        location: 'shadnagar',
        amenities: ['gated-community'],
        sort: 'price_asc',
        page: 2,
      }),
    ).toBe('category=VILLA_PLOTS&location=shadnagar&amenities=gated-community&sort=price_asc&page=2');
    expect(propertySearchHref({ category: 'VILLAS' })).toBe('/properties?category=VILLAS');
    expect(propertySearchHref({})).toBe('/properties');
  });

  it('builds API list paths with defaults applied', () => {
    expect(buildPropertyListPath({})).toBe('/properties');
    expect(buildPropertyListPath({ page: 2 })).toBe('/properties?page=2');
    expect(buildPropertyListPath({ location: 'shadnagar', page: 1, limit: 9 })).toBe(
      '/properties?location=shadnagar&limit=9',
    );
    expect(buildPropertyListPath({ developer: 'sri-balaji', page: 3, limit: 9 })).toBe(
      '/properties?developer=sri-balaji&page=3&limit=9',
    );
  });
});
