/**
 * Development seed for LANDSADDA.
 *
 * This file contains reference data (roles, property types, locations,
 * amenities, settings) plus an optional development super admin. It refuses to
 * run when NODE_ENV=production. Do not use it to load real listings.
 */
import bcrypt from 'bcryptjs';
import {
  LocationType,
  Prisma,
  PrismaClient,
  PropertyCategory,
  UserStatus,
} from '@prisma/client';

const prisma = new PrismaClient();
const BCRYPT_ROUNDS = 12;

const ALL_PERMISSIONS: string[] = [
  'dashboard.read',
  'properties.read',
  'properties.create',
  'properties.update',
  'properties.delete',
  'properties.submit',
  'properties.approve',
  'properties.publish',
  'properties.read.assigned',
  'properties.update.assigned',
  'taxonomies.manage',
  'media.manage',
  'leads.read',
  'leads.assign',
  'leads.update',
  'leads.read.assigned',
  'leads.update.assigned',
  'users.manage',
  'agents.manage',
  'roles.manage',
  'reports.read',
  'seo.manage',
  'settings.manage',
  'audit_logs.read',
  'profile.read',
  'profile.update',
  'favorites.manage',
  'saved_searches.manage',
  'enquiries.create',
];

const ADMIN_PERMISSIONS = ALL_PERMISSIONS.filter((permission) => permission !== 'roles.manage');

const MANAGER_PERMISSIONS = [
  'dashboard.read',
  'properties.read',
  'properties.create',
  'properties.update',
  'properties.approve',
  'properties.publish',
  'media.manage',
  'taxonomies.manage',
  'leads.read',
  'leads.assign',
  'leads.update',
  'reports.read',
  'profile.read',
  'profile.update',
];

const AGENT_PERMISSIONS = [
  'dashboard.read',
  'properties.read.assigned',
  'properties.update.assigned',
  'leads.read.assigned',
  'leads.update.assigned',
  'profile.read',
  'profile.update',
];

const USER_PERMISSIONS = [
  'profile.read',
  'profile.update',
  'favorites.manage',
  'saved_searches.manage',
  'enquiries.create',
];

const roleSeeds = [
  {
    name: 'Super Admin',
    slug: 'super-admin',
    description: 'Full platform access, including roles and permissions.',
    permissions: ['*'],
  },
  {
    name: 'Admin',
    slug: 'admin',
    description: 'Manages properties, locations, leads, users, SEO and settings.',
    permissions: ADMIN_PERMISSIONS,
  },
  {
    name: 'Manager',
    slug: 'manager',
    description: 'Reviews properties and assigns leads to agents.',
    permissions: MANAGER_PERMISSIONS,
  },
  {
    name: 'Agent',
    slug: 'agent',
    description: 'Works only on assigned properties and assigned leads.',
    permissions: AGENT_PERMISSIONS,
  },
  {
    name: 'User',
    slug: 'user',
    description: 'Public registered user who saves properties and sends enquiries.',
    permissions: USER_PERMISSIONS,
  },
];

const propertyTypeSeeds = [
  {
    name: 'Open Plots',
    slug: 'open-plots',
    category: PropertyCategory.OPEN_PLOTS,
    description: 'Independent plots in approved layouts, ready for registration and construction.',
    icon: 'land-plot',
    sortOrder: 1,
  },
  {
    name: 'Villa Plots',
    slug: 'villa-plots',
    category: PropertyCategory.VILLA_PLOTS,
    description: 'Plots inside gated villa communities with shared infrastructure and amenities.',
    icon: 'fence',
    sortOrder: 2,
  },
  {
    name: 'Villas',
    slug: 'villas',
    category: PropertyCategory.VILLAS,
    description: 'Independent villas and duplex homes in gated communities.',
    icon: 'house',
    sortOrder: 3,
  },
  {
    name: 'Apartments',
    slug: 'apartments',
    category: PropertyCategory.APARTMENTS,
    description: 'Flats in gated residential towers with community amenities.',
    icon: 'building-2',
    sortOrder: 4,
  },
  {
    name: 'Commercial Properties',
    slug: 'commercial-properties',
    category: PropertyCategory.COMMERCIAL_PROPERTIES,
    description: 'Shops, offices, warehouses and commercial land for business use.',
    icon: 'store',
    sortOrder: 5,
  },
  {
    name: 'Agricultural Land',
    slug: 'agricultural-land',
    category: PropertyCategory.AGRICULTURAL_LAND,
    description: 'Farm land and agricultural parcels in and around Telangana.',
    icon: 'wheat',
    sortOrder: 6,
  },
];

interface LocationSeed {
  name: string;
  slug: string;
  type: LocationType;
  parentSlug: string | null;
  description: string;
  latitude: number;
  longitude: number;
  isFeatured: boolean;
  seoTitle: string;
  seoDescription: string;
}

// The hierarchy follows the product brief: India > Telangana > Hyderabad > Shadnagar > villages.
const locationSeeds: LocationSeed[] = [
  {
    name: 'India',
    slug: 'india',
    type: LocationType.COUNTRY,
    parentSlug: null,
    description:
      'LANDSADDA starts in Telangana and is designed to grow across India, one verified location at a time.',
    latitude: 22.3511,
    longitude: 78.6677,
    isFeatured: false,
    seoTitle: 'Real Estate in India | LANDSADDA',
    seoDescription:
      'Explore verified residential and commercial real estate opportunities across India with LANDSADDA.',
  },
  {
    name: 'Telangana',
    slug: 'telangana',
    type: LocationType.STATE,
    parentSlug: 'india',
    description:
      'Our home state. Explore open plots, villa plots, villas, apartments and commercial land across Telangana.',
    latitude: 17.9784,
    longitude: 79.5941,
    isFeatured: true,
    seoTitle: 'Real Estate in Telangana | LANDSADDA',
    seoDescription:
      'Find HMDA, DTCP and RERA-approved plots, villas and apartments across Telangana.',
  },
  {
    name: 'Hyderabad',
    slug: 'hyderabad',
    type: LocationType.CITY,
    parentSlug: 'telangana',
    description:
      'Hyderabad is the anchor market for LANDSADDA. Compare growth corridors, approvals and prices across the city and its fast-growing outskirts.',
    latitude: 17.385,
    longitude: 78.4867,
    isFeatured: true,
    seoTitle: 'Real Estate in Hyderabad | LANDSADDA',
    seoDescription:
      'Discover open plots, gated communities, villas and apartments in Hyderabad. Compare locations and approvals before you invest.',
  },
  {
    name: 'Shadnagar',
    slug: 'shadnagar',
    type: LocationType.MANDAL,
    parentSlug: 'hyderabad',
    description:
      'Shadnagar sits on the Bengaluru highway growth corridor and is known for plotted layouts close to the proposed industrial and pharma clusters.',
    latitude: 17.07,
    longitude: 78.205,
    isFeatured: true,
    seoTitle: 'Open Plots and Villa Plots in Shadnagar | LANDSADDA',
    seoDescription:
      'Compare DTCP and HMDA layouts, villa plots and open plots in Shadnagar with clear prices, approvals and location insights.',
  },
  {
    name: 'Rameshwaram',
    slug: 'rameshwaram',
    type: LocationType.VILLAGE,
    parentSlug: 'shadnagar',
    description:
      'A village near Shadnagar where plotted developments offer a quieter setting with road access to the Bengaluru highway.',
    latitude: 17.026,
    longitude: 78.176,
    isFeatured: false,
    seoTitle: 'Plots in Rameshwaram, Shadnagar | LANDSADDA',
    seoDescription:
      'Explore open and villa plots in Rameshwaram near Shadnagar and compare approvals, prices and connectivity.',
  },
  {
    name: 'Kadthal',
    slug: 'kadthal',
    type: LocationType.VILLAGE,
    parentSlug: 'shadnagar',
    description:
      'Kadthal is a plotted development hub near Shadnagar with several gated layouts and access to the regional ring road corridor.',
    latitude: 17.048,
    longitude: 78.314,
    isFeatured: true,
    seoTitle: 'Villa Plots in Kadthal, Shadnagar | LANDSADDA',
    seoDescription:
      'Find approved open plots and villa plots in Kadthal near Shadnagar. Compare prices, amenities and approvals in one place.',
  },
  {
    name: 'Ibrahimpatnam',
    slug: 'ibrahimpatnam',
    type: LocationType.MANDAL,
    parentSlug: 'hyderabad',
    description:
      'Ibrahimpatnam is a growing residential and industrial belt on the Srisailam highway with plotted layouts and gated communities.',
    latitude: 17.18,
    longitude: 78.64,
    isFeatured: true,
    seoTitle: 'Open Plots and Villas in Ibrahimpatnam | LANDSADDA',
    seoDescription:
      'Explore HMDA and DTCP layouts, villas and open plots in Ibrahimpatnam with prices, approvals and connectivity details.',
  },
  {
    name: 'Ghatkesar',
    slug: 'ghatkesar',
    type: LocationType.MANDAL,
    parentSlug: 'hyderabad',
    description:
      'Ghatkesar sits on the Warangal highway and the Outer Ring Road, making it a practical choice for plotted layouts and apartments.',
    latitude: 17.449,
    longitude: 78.686,
    isFeatured: true,
    seoTitle: 'Open Plots and Apartments in Ghatkesar | LANDSADDA',
    seoDescription:
      'Compare approved plots, villas and apartments in Ghatkesar with clear pricing and location insights from LANDSADDA.',
  },
];

const amenitySeeds = [
  { name: 'Gated Community', slug: 'gated-community', icon: 'shield-check', category: 'Security' },
  { name: '24x7 Security', slug: '24x7-security', icon: 'shield', category: 'Security' },
  { name: 'CCTV Surveillance', slug: 'cctv-surveillance', icon: 'cctv', category: 'Security' },
  { name: 'Blacktop Roads', slug: 'blacktop-roads', icon: 'route', category: 'Infrastructure' },
  { name: 'Underground Drainage', slug: 'underground-drainage', icon: 'waves', category: 'Infrastructure' },
  { name: 'Electricity Lines', slug: 'electricity-lines', icon: 'zap', category: 'Infrastructure' },
  { name: 'Water Supply', slug: 'water-supply', icon: 'droplets', category: 'Infrastructure' },
  { name: 'Avenue Plantation', slug: 'avenue-plantation', icon: 'trees', category: 'Infrastructure' },
  { name: 'Street Lighting', slug: 'street-lighting', icon: 'lightbulb', category: 'Infrastructure' },
  { name: 'Clubhouse', slug: 'clubhouse', icon: 'building', category: 'Community' },
  { name: 'Swimming Pool', slug: 'swimming-pool', icon: 'waves', category: 'Lifestyle' },
  { name: 'Children Play Area', slug: 'children-play-area', icon: 'baby', category: 'Community' },
  { name: 'Gym', slug: 'gym', icon: 'dumbbell', category: 'Lifestyle' },
  { name: 'Landscaped Gardens', slug: 'landscaped-gardens', icon: 'flower-2', category: 'Lifestyle' },
  { name: 'Jogging Track', slug: 'jogging-track', icon: 'footprints', category: 'Lifestyle' },
  { name: 'Power Backup', slug: 'power-backup', icon: 'battery-charging', category: 'Infrastructure' },
  { name: 'Visitor Parking', slug: 'visitor-parking', icon: 'circle-parking', category: 'Infrastructure' },
];

const siteSettingSeeds: Array<{
  key: string;
  value: Prisma.InputJsonValue;
  group: string;
  label: string;
  description: string;
  isPublic: boolean;
}> = [
  {
    key: 'site.name',
    value: 'LANDSADDA',
    group: 'general',
    label: 'Site name',
    description: 'Brand name shown across the website.',
    isPublic: true,
  },
  {
    key: 'site.tagline',
    value: 'Find. Compare. Invest.',
    group: 'general',
    label: 'Tagline',
    description: 'Short brand promise used in titles and the footer.',
    isPublic: true,
  },
  {
    key: 'site.contact_email',
    value: 'hello@landsadda.com',
    group: 'contact',
    label: 'Public contact email',
    description: 'Shown on the contact page and footer.',
    isPublic: true,
  },
  {
    key: 'site.primary_city',
    value: 'Hyderabad',
    group: 'general',
    label: 'Primary city',
    description: 'Default city for search and homepage content.',
    isPublic: true,
  },
  {
    key: 'seo.default_title',
    value: 'LANDSADDA | Find. Compare. Invest.',
    group: 'seo',
    label: 'Default meta title',
    description: 'Fallback title for pages without their own SEO title.',
    isPublic: true,
  },
  {
    key: 'seo.default_description',
    value:
      'Explore open plots, villa plots, villas and apartments in Hyderabad and Telangana. Compare prices, approvals and locations with LANDSADDA.',
    group: 'seo',
    label: 'Default meta description',
    description: 'Fallback description for pages without their own SEO description.',
    isPublic: true,
  },
  {
    key: 'enquiries.notification_email',
    value: 'sales@landsadda.com',
    group: 'enquiries',
    label: 'Lead notification inbox',
    description: 'Internal inbox that receives new property enquiries.',
    isPublic: false,
  },
];

const homeSeo = {
  metaTitle: 'LANDSADDA | Find. Compare. Invest.',
  metaDescription:
    'Discover open plots, villa plots, villas and apartments in Hyderabad and Telangana. Compare prices, approvals and locations in one place.',
  canonicalUrl: 'https://landsadda.com/',
  ogTitle: 'LANDSADDA | Find. Compare. Invest.',
  ogDescription:
    'A modern property discovery platform for Hyderabad and Telangana. Find, compare and invest with confidence.',
};

const homeStructuredData: Prisma.InputJsonObject = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: 'LANDSADDA',
  url: 'https://landsadda.com/',
  slogan: 'Find. Compare. Invest.',
  areaServed: 'Hyderabad, Telangana, India',
};

async function seedRoles(): Promise<Map<string, string>> {
  const roleIds = new Map<string, string>();

  for (const role of roleSeeds) {
    const record = await prisma.role.upsert({
      where: { slug: role.slug },
      update: {
        name: role.name,
        description: role.description,
        permissions: role.permissions,
        isSystem: true,
      },
      create: {
        name: role.name,
        slug: role.slug,
        description: role.description,
        permissions: role.permissions,
        isSystem: true,
      },
    });

    roleIds.set(role.slug, record.id);
  }

  return roleIds;
}

async function seedPropertyTypes(): Promise<number> {
  for (const type of propertyTypeSeeds) {
    await prisma.propertyType.upsert({
      where: { slug: type.slug },
      update: {
        name: type.name,
        category: type.category,
        description: type.description,
        icon: type.icon,
        sortOrder: type.sortOrder,
        isActive: true,
      },
      create: type,
    });
  }

  return propertyTypeSeeds.length;
}

async function seedLocations(): Promise<number> {
  const locationIds = new Map<string, string>();

  for (const location of locationSeeds) {
    const parentId = location.parentSlug ? locationIds.get(location.parentSlug) : null;

    if (location.parentSlug && !parentId) {
      throw new Error(
        `Location seed order error: parent "${location.parentSlug}" must be seeded before "${location.slug}".`,
      );
    }

    const shared = {
      name: location.name,
      type: location.type,
      parentId,
      description: location.description,
      latitude: location.latitude,
      longitude: location.longitude,
      isFeatured: location.isFeatured,
      isActive: true,
      seoTitle: location.seoTitle,
      seoDescription: location.seoDescription,
      deletedAt: null,
    };

    const record = await prisma.location.upsert({
      where: { slug: location.slug },
      update: shared,
      create: { ...shared, slug: location.slug },
    });

    locationIds.set(location.slug, record.id);
  }

  return locationSeeds.length;
}

async function seedAmenities(): Promise<number> {
  for (const [index, amenity] of amenitySeeds.entries()) {
    await prisma.amenity.upsert({
      where: { slug: amenity.slug },
      update: {
        name: amenity.name,
        icon: amenity.icon,
        category: amenity.category,
        isActive: true,
        sortOrder: index + 1,
      },
      create: { ...amenity, sortOrder: index + 1, isActive: true },
    });
  }

  return amenitySeeds.length;
}

async function seedSiteSettings(): Promise<number> {
  for (const setting of siteSettingSeeds) {
    await prisma.siteSetting.upsert({
      where: { key: setting.key },
      update: {
        value: setting.value,
        group: setting.group,
        label: setting.label,
        description: setting.description,
        isPublic: setting.isPublic,
      },
      create: setting,
    });
  }

  await prisma.seoMetadata.upsert({
    where: { entityType_slug: { entityType: 'HOME', slug: 'home' } },
    update: {
      ...homeSeo,
      ogImageUrl: null,
      noIndex: false,
      structuredData: homeStructuredData,
    },
    create: {
      entityType: 'HOME',
      slug: 'home',
      ...homeSeo,
      structuredData: homeStructuredData,
    },
  });

  return siteSettingSeeds.length + 1;
}

async function seedAdmin(roleIds: Map<string, string>): Promise<string | null> {
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  const name = process.env.SEED_ADMIN_NAME?.trim() || 'Landsadda Admin';

  if (!email || !password) {
    console.warn(
      'SEED_ADMIN_EMAIL or SEED_ADMIN_PASSWORD is not set. Skipped the development super admin.',
    );
    return null;
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('SEED_ADMIN_EMAIL must be a valid email address.');
  }

  if (password.length < 12) {
    throw new Error('SEED_ADMIN_PASSWORD must contain at least 12 characters.');
  }

  const superAdminRoleId = roleIds.get('super-admin');

  if (!superAdminRoleId) {
    throw new Error('The super-admin role is missing. Seed roles before the admin user.');
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

  const admin = await prisma.user.upsert({
    where: { email },
    update: {
      name,
      passwordHash,
      status: UserStatus.ACTIVE,
      emailVerifiedAt: new Date(),
      deletedAt: null,
    },
    create: {
      name,
      email,
      passwordHash,
      status: UserStatus.ACTIVE,
      emailVerifiedAt: new Date(),
    },
  });

  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: admin.id, roleId: superAdminRoleId } },
    update: {},
    create: { userId: admin.id, roleId: superAdminRoleId },
  });

  return admin.email;
}

async function main(): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('The development seed is disabled when NODE_ENV=production.');
  }

  console.log('Seeding LANDSADDA reference data (development only)...');

  const roleIds = await seedRoles();
  const propertyTypeCount = await seedPropertyTypes();
  const locationCount = await seedLocations();
  const amenityCount = await seedAmenities();
  const settingCount = await seedSiteSettings();
  const adminEmail = await seedAdmin(roleIds);

  console.log('Seed completed:');
  console.log(`  Roles: ${roleIds.size}`);
  console.log(`  Property types: ${propertyTypeCount}`);
  console.log(`  Locations: ${locationCount}`);
  console.log(`  Amenities: ${amenityCount}`);
  console.log(`  Site settings and home SEO: ${settingCount}`);
  console.log(`  Development super admin: ${adminEmail ?? 'skipped'}`);
}

main()
  .catch((error: unknown) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(() => {
    void prisma.$disconnect();
  });
