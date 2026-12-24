import { propertyListQuerySchema, serializePropertySearchQuery } from '@landsadda/validation';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { createAuthService } from '../src/modules/auth/auth.service';
import type { AuthService } from '../src/modules/auth/auth.types';
import { createLocationService } from '../src/modules/locations/locations.service';
import type { LocationService } from '../src/modules/locations/locations.types';
import { createPropertyService } from '../src/modules/properties/properties.service';
import type { PropertyService } from '../src/modules/properties/properties.types';
import { createSearchService } from '../src/modules/search/search.service';
import type { SearchService } from '../src/modules/search/search.types';
import {
  createInMemoryAuthRepository,
  type InMemoryAuthRepository,
} from './helpers/inMemoryAuthRepository';
import {
  createInMemoryLocationRepository,
  type InMemoryLocationRepository,
} from './helpers/inMemoryLocationRepository';
import {
  createInMemoryPropertyRepository,
  PROPERTY_FIXTURES,
  type InMemoryPropertyRepository,
} from './helpers/inMemoryPropertyRepository';

const ACCESS_SECRET = 'unit-test-access-secret-that-is-at-least-32-characters';
const REFRESH_SECRET = 'unit-test-refresh-secret-that-is-at-least-32-characters';
const PASSWORD = 'Str0ngPassw0rd!';

interface Actor {
  id: string;
  token: string;
}

interface Harness {
  app: ReturnType<typeof createApp>;
  authRepository: InMemoryAuthRepository;
  propertyRepository: InMemoryPropertyRepository;
  locationRepository: InMemoryLocationRepository;
  authService: AuthService;
  propertyService: PropertyService;
  locationService: LocationService;
  searchService: SearchService;
}

function buildHarness(): Harness {
  const authRepository = createInMemoryAuthRepository();
  const clock = new Date('2026-06-01T10:00:00.000Z');
  const authService = createAuthService({
    repository: authRepository,
    accessSecret: ACCESS_SECRET,
    refreshSecret: REFRESH_SECRET,
    accessTtlSeconds: 900,
    refreshTtlDays: 30,
    bcryptRounds: 4,
    now: () => new Date(clock),
  });
  const propertyRepository = createInMemoryPropertyRepository({
    findUser: async (id) => {
      const account = await authRepository.findUserById(id);
      return account
        ? {
            id: account.id,
            name: account.name,
            email: account.email,
            status: account.status,
            deletedAt: account.deletedAt,
            roles: account.roles.map((role) => role.slug),
          }
        : null;
    },
  });
  const propertyService = createPropertyService({
    repository: propertyRepository,
    now: () => new Date(clock),
  });
  const locationRepository = createInMemoryLocationRepository({
    propertyRepository,
    now: () => new Date(clock),
  });
  const locationService = createLocationService({
    repository: locationRepository,
    now: () => new Date(clock),
  });
  const searchService = createSearchService({ propertyRepository, locationRepository });
  const app = createApp({ authService, propertyService, locationService, searchService });

  return {
    app,
    authRepository,
    propertyRepository,
    locationRepository,
    authService,
    propertyService,
    locationService,
    searchService,
  };
}

async function createAdmin(harness: Harness): Promise<Actor> {
  const passwordHash = await bcrypt.hash(PASSWORD, 4);
  const user = harness.authRepository.addUser({
    name: 'Platform Admin',
    email: 'admin@example.com',
    passwordHash,
    roleSlugs: ['super-admin'],
  });
  const login = await request(harness.app)
    .post('/api/v1/auth/login')
    .send({ email: 'admin@example.com', password: PASSWORD });

  expect(login.status).toBe(200);
  return { id: user.id, token: login.body.data.tokens.accessToken as string };
}

function bearer(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}` };
}

const BASE_PROPERTY = {
  title: 'Sunrise Gated Villa Plot in Shadnagar',
  description:
    'A 300 square yard DTCP approved villa plot in a gated layout with blacktop roads and clear title.',
  propertyTypeId: PROPERTY_FIXTURES.propertyTypes.openPlots,
  listingType: 'SALE',
  price: 4500000,
  pricePerSqYard: 15000,
  area: 300,
  areaUnit: 'SQ_YARD',
  locationId: PROPERTY_FIXTURES.locations.shadnagar,
  address: 'Survey 45, Kadthal Road, Shadnagar, Telangana',
  facing: 'EAST',
  approvalType: 'DTCP',
  developerId: PROPERTY_FIXTURES.developer,
  amenityIds: [
    PROPERTY_FIXTURES.amenities.gatedCommunity,
    PROPERTY_FIXTURES.amenities.waterSupply,
  ],
} as const;

const HYDERABAD_APARTMENT = {
  title: 'Premium Apartment in Hyderabad',
  description:
    'A bright three bedroom apartment in Gachibowli, Hyderabad with clubhouse access and covered parking.',
  propertyTypeId: PROPERTY_FIXTURES.propertyTypes.apartments,
  listingType: 'SALE',
  price: 9500000,
  pricePerSqYard: 8000,
  area: 1200,
  areaUnit: 'SQ_FT',
  locationId: PROPERTY_FIXTURES.locations.hyderabad,
  address: 'Gachibowli Main Road, Hyderabad, Telangana',
  facing: 'WEST',
  approvalType: 'HMDA',
  amenityIds: [],
} as const;

const KADTHAL_PLOT = {
  title: 'Kadthal Open Plot',
  description:
    'An open plot in Kadthal near the regional ring road with water supply and clear title.',
  propertyTypeId: PROPERTY_FIXTURES.propertyTypes.openPlots,
  listingType: 'SALE',
  price: 3000000,
  pricePerSqYard: 6000,
  area: 500,
  areaUnit: 'SQ_YARD',
  locationId: PROPERTY_FIXTURES.locations.kadthal,
  address: 'Survey 18, Kadthal, Shadnagar, Telangana',
  facing: 'NORTH',
  approvalType: 'DTCP',
  developerId: PROPERTY_FIXTURES.developer,
  amenityIds: [PROPERTY_FIXTURES.amenities.waterSupply],
} as const;

async function seedProperty(
  harness: Harness,
  token: string,
  payload: Record<string, unknown>,
  publish: boolean,
): Promise<string> {
  const created = await request(harness.app)
    .post('/api/v1/properties')
    .set(bearer(token))
    .send(payload);

  expect(created.status).toBe(201);
  const id = created.body.data.id as string;

  if (publish) {
    for (const action of ['submit', 'approve', 'publish']) {
      const response = await request(harness.app)
        .post(`/api/v1/properties/${id}/${action}`)
        .set(bearer(token));
      expect(response.status).toBe(200);
    }
  }

  return id;
}

function titles(response: { body: { data: Array<{ title: string }> } }): string[] {
  return response.body.data.map((item) => item.title);
}

describe('property search: slug filters, multi-word search and sorting', () => {
  let harness: Harness;
  let admin: Actor;

  beforeEach(async () => {
    harness = buildHarness();
    admin = await createAdmin(harness);
    await seedProperty(harness, admin.token, { ...BASE_PROPERTY }, true);
    await seedProperty(harness, admin.token, { ...HYDERABAD_APARTMENT }, true);
    await seedProperty(harness, admin.token, { ...KADTHAL_PLOT }, true);
  });

  it('filters by location slug including child locations', async () => {
    const all = await request(harness.app).get('/api/v1/properties?location=india');
    expect(all.status).toBe(200);
    expect(all.body.meta.pagination.total).toBe(3);

    const hyderabad = await request(harness.app).get('/api/v1/properties?location=hyderabad');
    expect(hyderabad.body.data).toHaveLength(3);

    const shadnagar = await request(harness.app).get('/api/v1/properties?location=shadnagar');
    expect(titles(shadnagar)).toEqual([
      'Kadthal Open Plot',
      'Sunrise Gated Villa Plot in Shadnagar',
    ]);

    const kadthal = await request(harness.app).get('/api/v1/properties?location=kadthal');
    expect(titles(kadthal)).toEqual(['Kadthal Open Plot']);

    const unknown = await request(harness.app).get('/api/v1/properties?location=atlantis');
    expect(unknown.status).toBe(200);
    expect(unknown.body.data).toEqual([]);
    expect(unknown.body.meta.pagination.total).toBe(0);
  });

  it('filters by property type slug, developer slug and amenity slugs', async () => {
    const apartments = await request(harness.app).get('/api/v1/properties?type=apartments');
    expect(titles(apartments)).toEqual(['Premium Apartment in Hyderabad']);

    const openPlots = await request(harness.app).get('/api/v1/properties?type=open-plots');
    expect(openPlots.body.data).toHaveLength(2);

    const sunrise = await request(harness.app).get(
      '/api/v1/properties?developer=sunrise-developers',
    );
    expect(sunrise.body.data).toHaveLength(2);

    const bothAmenities = await request(harness.app).get(
      '/api/v1/properties?amenities=gated-community,water-supply',
    );
    expect(titles(bothAmenities)).toEqual(['Sunrise Gated Villa Plot in Shadnagar']);

    const waterOnly = await request(harness.app).get(
      '/api/v1/properties?amenities=water-supply',
    );
    expect(waterOnly.body.data).toHaveLength(2);

    const duplicated = await request(harness.app).get(
      '/api/v1/properties?amenities=water-supply,water-supply',
    );
    expect(duplicated.body.data).toHaveLength(2);

    const unknownType = await request(harness.app).get('/api/v1/properties?type=castles');
    expect(unknownType.body.data).toEqual([]);

    const unknownDeveloper = await request(harness.app).get(
      '/api/v1/properties?developer=nobody',
    );
    expect(unknownDeveloper.body.data).toEqual([]);

    const unknownAmenity = await request(harness.app).get(
      '/api/v1/properties?amenities=water-supply,unknown',
    );
    expect(unknownAmenity.body.data).toEqual([]);
  });

  it('matches every word of q across title, address, description, location, developer and type', async () => {
    const villaKadthal = await request(harness.app).get(
      '/api/v1/properties?q=villa%20kadthal',
    );
    expect(villaKadthal.status).toBe(200);
    expect(titles(villaKadthal)).toEqual(['Sunrise Gated Villa Plot in Shadnagar']);

    const apartmentHyderabad = await request(harness.app).get(
      '/api/v1/properties?q=apartment%20hyderabad',
    );
    expect(titles(apartmentHyderabad)).toEqual(['Premium Apartment in Hyderabad']);

    const noMatch = await request(harness.app).get(
      '/api/v1/properties?q=apartment%20kadthal',
    );
    expect(noMatch.body.data).toEqual([]);

    const byDeveloperName = await request(harness.app).get(
      '/api/v1/properties?q=sunrise%20developers',
    );
    expect(byDeveloperName.body.data).toHaveLength(2);

    const byTypeName = await request(harness.app).get(
      '/api/v1/properties?q=apartments%20gachibowli',
    );
    expect(titles(byTypeName)).toEqual(['Premium Apartment in Hyderabad']);

    const blank = await request(harness.app).get('/api/v1/properties?q=%20%20');
    expect(blank.body.data).toHaveLength(3);
  });

  it('supports oldest and price-per-square-yard sorting', async () => {
    const newest = await request(harness.app).get('/api/v1/properties?sort=newest');
    expect(titles(newest)).toEqual([
      'Kadthal Open Plot',
      'Premium Apartment in Hyderabad',
      'Sunrise Gated Villa Plot in Shadnagar',
    ]);

    const oldest = await request(harness.app).get('/api/v1/properties?sort=oldest');
    expect(titles(oldest)).toEqual([
      'Sunrise Gated Villa Plot in Shadnagar',
      'Premium Apartment in Hyderabad',
      'Kadthal Open Plot',
    ]);

    const psfAsc = await request(harness.app).get(
      '/api/v1/properties?sort=price_per_sq_yard_asc',
    );
    expect(titles(psfAsc)).toEqual([
      'Kadthal Open Plot',
      'Premium Apartment in Hyderabad',
      'Sunrise Gated Villa Plot in Shadnagar',
    ]);

    const psfDesc = await request(harness.app).get(
      '/api/v1/properties?sort=price_per_sq_yard_desc',
    );
    expect(titles(psfDesc)).toEqual([
      'Sunrise Gated Villa Plot in Shadnagar',
      'Premium Apartment in Hyderabad',
      'Kadthal Open Plot',
    ]);
  });

  it('rejects conflicting or malformed filter parameters', async () => {
    const typeConflict = await request(harness.app).get(
      `/api/v1/properties?type=open-plots&propertyTypeId=${PROPERTY_FIXTURES.propertyTypes.openPlots}`,
    );
    expect(typeConflict.status).toBe(422);
    expect(typeConflict.body.error.code).toBe('VALIDATION_ERROR');

    const locationConflict = await request(harness.app).get(
      `/api/v1/properties?location=shadnagar&locationId=${PROPERTY_FIXTURES.locations.shadnagar}`,
    );
    expect(locationConflict.status).toBe(422);

    const badSlug = await request(harness.app).get('/api/v1/properties?type=Bad Slug');
    expect(badSlug.status).toBe(422);

    const tooManyAmenities = await request(harness.app).get(
      `/api/v1/properties?amenities=${Array.from({ length: 11 }, (_, index) => `amenity-${index}`).join(',')}`,
    );
    expect(tooManyAmenities.status).toBe(422);

    const badSort = await request(harness.app).get('/api/v1/properties?sort=cheapest');
    expect(badSort.status).toBe(422);
  });
});

describe('search: autocomplete and filter metadata', () => {
  let harness: Harness;
  let admin: Actor;

  beforeEach(async () => {
    harness = buildHarness();
    admin = await createAdmin(harness);
  });

  it('returns published property and active location suggestions with hierarchy paths', async () => {
    await seedProperty(harness, admin.token, { ...BASE_PROPERTY }, true);
    await seedProperty(harness, admin.token, { ...HYDERABAD_APARTMENT }, true);
    await seedProperty(
      harness,
      admin.token,
      { ...KADTHAL_PLOT, title: 'Secret Draft Plot' },
      false,
    );

    const shadnagar = await request(harness.app).get('/api/v1/search/autocomplete?q=sha');
    expect(shadnagar.status).toBe(200);
    expect(shadnagar.body.data.query).toBe('sha');
    expect(shadnagar.body.data.locations).toEqual([
      {
        id: '22222222-2222-4222-8222-222222222222',
        name: 'Shadnagar',
        slug: 'shadnagar',
        type: 'MANDAL',
        path: 'India > Telangana > Hyderabad > Shadnagar',
      },
    ]);
    expect(shadnagar.body.data.properties).toEqual([
      expect.objectContaining({
        title: 'Sunrise Gated Villa Plot in Shadnagar',
        slug: 'sunrise-gated-villa-plot-in-shadnagar',
        price: 4500000,
        primaryImageUrl: null,
        location: { id: PROPERTY_FIXTURES.locations.shadnagar, name: 'Shadnagar', slug: 'shadnagar' },
      }),
    ]);

    const kadthal = await request(harness.app).get('/api/v1/search/autocomplete?q=ka');
    expect(kadthal.body.data.locations).toEqual([
      expect.objectContaining({
        name: 'Kadthal',
        path: 'India > Telangana > Hyderabad > Shadnagar > Kadthal',
      }),
    ]);

    const premium = await request(harness.app).get('/api/v1/search/autocomplete?q=premium');
    expect(premium.body.data.locations).toEqual([]);
    expect(premium.body.data.properties.map((item: { title: string }) => item.title)).toEqual([
      'Premium Apartment in Hyderabad',
    ]);

    const inactive = await request(harness.app).get('/api/v1/search/autocomplete?q=old');
    expect(inactive.body.data.locations).toEqual([]);

    const draft = await request(harness.app).get('/api/v1/search/autocomplete?q=secret');
    expect(draft.body.data.properties).toEqual([]);

    const limited = await request(harness.app).get('/api/v1/search/autocomplete?q=ka&limit=1');
    expect(limited.body.data.locations).toHaveLength(1);
    expect(limited.body.data.properties).toHaveLength(1);
  });

  it('validates autocomplete query parameters', async () => {
    const tooShort = await request(harness.app).get('/api/v1/search/autocomplete?q=a');
    expect(tooShort.status).toBe(422);
    expect(tooShort.body.error.code).toBe('VALIDATION_ERROR');

    const missing = await request(harness.app).get('/api/v1/search/autocomplete');
    expect(missing.status).toBe(422);

    const badLimit = await request(harness.app).get('/api/v1/search/autocomplete?q=sha&limit=20');
    expect(badLimit.status).toBe(422);

    const zeroLimit = await request(harness.app).get('/api/v1/search/autocomplete?q=sha&limit=0');
    expect(zeroLimit.status).toBe(422);
  });

  it('returns filter options and published price and area ranges', async () => {
    await seedProperty(harness, admin.token, { ...BASE_PROPERTY }, false);

    const emptyFilters = await request(harness.app).get('/api/v1/search/filters');
    expect(emptyFilters.status).toBe(200);
    expect(emptyFilters.body.data.priceRange).toBeNull();
    expect(emptyFilters.body.data.areaRange).toBeNull();

    await seedProperty(harness, admin.token, { ...HYDERABAD_APARTMENT }, true);
    const firstPublished = harness.propertyRepository.properties.find(
      (property) => property.status === 'PUBLISHED',
    );
    expect(firstPublished).toBeDefined();
    await seedProperty(harness, admin.token, { ...KADTHAL_PLOT }, true);

    const published = harness.propertyRepository.properties.filter(
      (property) => property.status === 'PUBLISHED',
    );
    const minPrice = Math.min(...published.map((property) => property.price));
    const maxPrice = Math.max(...published.map((property) => property.price));
    const minArea = Math.min(...published.map((property) => property.area));
    const maxArea = Math.max(...published.map((property) => property.area));

    const response = await request(harness.app).get('/api/v1/search/filters');
    expect(response.status).toBe(200);
    const data = response.body.data;

    expect(data.priceRange).toEqual({ min: minPrice, max: maxPrice });
    expect(data.areaRange).toEqual({ min: minArea, max: maxArea });
    expect(data.categories).toHaveLength(6);
    expect(data.categories[0]).toEqual({ value: 'OPEN_PLOTS', label: 'Open Plots' });
    expect(data.listingTypes).toEqual([
      { value: 'SALE', label: 'For Sale' },
      { value: 'RENT', label: 'For Rent' },
    ]);
    expect(data.facings).toHaveLength(8);
    expect(data.approvalTypes).toHaveLength(5);
    expect(data.sortOptions.map((item: { value: string }) => item.value)).toEqual([
      'newest',
      'oldest',
      'price_asc',
      'price_desc',
      'area_asc',
      'area_desc',
      'price_per_sq_yard_asc',
      'price_per_sq_yard_desc',
    ]);
    expect(data.propertyTypes).toEqual([
      {
        id: PROPERTY_FIXTURES.propertyTypes.openPlots,
        name: 'Open Plots',
        slug: 'open-plots',
        category: 'OPEN_PLOTS',
      },
      {
        id: PROPERTY_FIXTURES.propertyTypes.apartments,
        name: 'Apartments',
        slug: 'apartments',
        category: 'APARTMENTS',
      },
    ]);
    expect(data.locations.map((item: { slug: string }) => item.slug)).toEqual([
      'hyderabad',
      'india',
      'kadthal',
      'rameshwaram',
      'shadnagar',
      'telangana',
    ]);
    expect(data.locations.find((item: { slug: string }) => item.slug === 'shadnagar')).toEqual({
      id: PROPERTY_FIXTURES.locations.shadnagar,
      name: 'Shadnagar',
      slug: 'shadnagar',
      type: 'MANDAL',
      parentId: PROPERTY_FIXTURES.locations.hyderabad,
    });
    expect(data.amenities).toEqual([
      {
        id: PROPERTY_FIXTURES.amenities.gatedCommunity,
        name: 'Gated Community',
        slug: 'gated-community',
        icon: 'shield-check',
        category: 'Security',
      },
      {
        id: PROPERTY_FIXTURES.amenities.waterSupply,
        name: 'Water Supply',
        slug: 'water-supply',
        icon: 'droplets',
        category: 'Infrastructure',
      },
    ]);
  });
});

describe('shareable property search URLs', () => {
  it('builds a stable query string in a fixed order and drops defaults', () => {
    const query = serializePropertySearchQuery({
      location: 'shadnagar',
      amenities: ['gated-community', 'water-supply'],
      minPrice: 1000000,
      maxPrice: 5000000,
      category: 'OPEN_PLOTS',
      sort: 'price_asc',
      page: 2,
    });

    expect(query).toBe(
      'category=OPEN_PLOTS&location=shadnagar&amenities=gated-community,water-supply&minPrice=1000000&maxPrice=5000000&sort=price_asc&page=2',
    );

    expect(serializePropertySearchQuery({ sort: 'newest', page: 1, limit: 12 })).toBe('');
    expect(serializePropertySearchQuery({ q: 'gated villa', featured: true })).toBe(
      'q=gated%20villa&featured=true',
    );
  });

  it('produces query strings that the property list schema accepts', () => {
    const query = serializePropertySearchQuery({
      location: 'shadnagar',
      type: 'open-plots',
      amenities: ['gated-community'],
      minPrice: 1000000,
      maxPrice: 5000000,
      sort: 'price_per_sq_yard_asc',
      page: 2,
      limit: 24,
    });

    const parsed = propertyListQuerySchema.parse(
      Object.fromEntries(new URLSearchParams(query)),
    );

    expect(parsed).toMatchObject({
      location: 'shadnagar',
      type: 'open-plots',
      amenities: ['gated-community'],
      minPrice: 1000000,
      maxPrice: 5000000,
      sort: 'price_per_sq_yard_asc',
      page: 2,
      limit: 24,
    });
  });

  it('rejects invalid search parameters before building a URL', () => {
    expect(() => serializePropertySearchQuery({ minPrice: 500, maxPrice: 100 })).toThrow();
    expect(() =>
      serializePropertySearchQuery({
        location: 'shadnagar',
        locationId: '22222222-2222-4222-8222-222222222222',
      }),
    ).toThrow();
    expect(() =>
      serializePropertySearchQuery({ location: 'Not A Slug' }),
    ).toThrow();
  });
});
