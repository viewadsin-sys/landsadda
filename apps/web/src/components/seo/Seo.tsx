import { createContext, useContext, useEffect } from 'react';
import { appConfig } from '../../config/env';
import { resolveMeta, safeJson, type PageMeta, type ResolvedMeta } from '../../lib/seo';

export type MetaCollector = (meta: PageMeta) => void;

/** Server rendering uses this context to collect the page head. */
export const MetaContext = createContext<MetaCollector | null>(null);

function setMetaTag(attribute: 'name' | 'property', key: string, content: string | null): void {
  if (typeof document === 'undefined') return;

  let element = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);

  if (!content) {
    element?.remove();
    return;
  }

  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }

  element.setAttribute('content', content);
}

function setCanonical(href: string | null): void {
  if (typeof document === 'undefined') return;

  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');

  if (!href) {
    link?.remove();
    return;
  }

  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }

  link.setAttribute('href', href);
}

function applyMeta(resolved: ResolvedMeta): void {
  if (typeof document === 'undefined') return;

  document.title = resolved.title;
  setMetaTag('name', 'description', resolved.description);
  setMetaTag('name', 'robots', resolved.robots);
  setCanonical(resolved.canonical);
  setMetaTag('property', 'og:type', resolved.type === 'article' ? 'article' : 'website');
  setMetaTag('property', 'og:site_name', 'LANDSADDA');
  setMetaTag('property', 'og:title', resolved.title);
  setMetaTag('property', 'og:description', resolved.description);
  setMetaTag('property', 'og:url', resolved.canonical);
  setMetaTag('property', 'og:image', resolved.image);
  setMetaTag('name', 'twitter:card', resolved.image ? 'summary_large_image' : 'summary');
  setMetaTag('name', 'twitter:title', resolved.title);
  setMetaTag('name', 'twitter:description', resolved.description);

  document.head
    .querySelectorAll('script[data-seo-jsonld="true"]')
    .forEach((node) => node.remove());

  for (const item of resolved.jsonLd) {
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.dataset.seoJsonld = 'true';
    script.textContent = safeJson(item);
    document.head.appendChild(script);
  }
}

/** Sets page metadata on the client and collects it during server rendering. */
export function Seo({ meta }: { meta: PageMeta }) {
  const collect = useContext(MetaContext);

  if (collect) {
    collect(meta);
  }

  useEffect(() => {
    applyMeta(resolveMeta(meta, appConfig.siteUrl));
  }, [meta]);

  return null;
}
