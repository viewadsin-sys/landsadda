function normalizeBaseUrl(value: string | undefined): string {
  const trimmed = value?.trim();

  if (!trimmed) {
    return '/api/v1';
  }

  return trimmed.endsWith('/') ? trimmed.slice(0, -1) : trimmed;
}

function normalizeSiteUrl(value: string | undefined): string {
  const trimmed = value?.trim();

  if (!trimmed) {
    return 'http://localhost:3000';
  }

  return trimmed.endsWith('/') ? trimmed.slice(0, -1) : trimmed;
}

const configuredSiteUrl = normalizeSiteUrl(import.meta.env.VITE_SITE_URL);

let runtimeSiteUrl: string | null = null;

/** Sets the site origin for one server render. Pass null to use the build value. */
export function setRuntimeSiteUrl(value: string | null): void {
  runtimeSiteUrl = value ? value.replace(/\/+$/, '') : null;
}

export const appConfig = {
  siteName: 'LANDSADDA',
  tagline: 'Find. Compare. Invest.',
  apiBaseUrl: normalizeBaseUrl(import.meta.env.VITE_API_BASE_URL),
  get siteUrl(): string {
    return runtimeSiteUrl ?? configuredSiteUrl;
  },
  wordpressApiUrl: import.meta.env.VITE_WORDPRESS_API_URL?.trim() || null,
} as const;

export type AppConfig = typeof appConfig;
