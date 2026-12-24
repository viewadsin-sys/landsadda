import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Seo } from '../components/seo/Seo';
import { Badge, Breadcrumbs } from '../components/ui/States';
import { appConfig } from '../config/env';
import { getPolicy, POLICIES } from '../features/policies/content';
import { formatDate } from '../lib/format';
import { breadcrumbStructuredData, webPageStructuredData, type PageMeta } from '../lib/seo';
import { NotFoundPage } from './NotFoundPage';

export function PolicyPage({ slug }: { slug: string }) {
  const policy = getPolicy(slug);

  const meta = useMemo<PageMeta>(() => {
    if (!policy) {
      return {
        title: 'Policy not found | LANDSADDA',
        description: 'The policy page you requested could not be found.',
        path: `/${slug}`,
        robots: 'noindex,follow',
        noCanonical: true,
        status: 404,
      };
    }

    return {
      title: `${policy.title} | LANDSADDA`,
      description: policy.summary,
      path: `/${policy.slug}`,
      jsonLd: [
        breadcrumbStructuredData(
          [
            { name: 'Home', path: '/' },
            { name: policy.title, path: `/${policy.slug}` },
          ],
          appConfig.siteUrl,
        ),
        webPageStructuredData(policy.title, policy.summary, `/${policy.slug}`, appConfig.siteUrl),
      ],
    };
  }, [policy, slug]);

  if (!policy) {
    return (
      <NotFoundPage
        title="Policy not found"
        message="This policy page does not exist. Read our Privacy Policy, Terms of Use or Disclaimer from the links below."
      />
    );
  }

  return (
    <>
      <Seo meta={meta} />

      <section className="hero-grid relative overflow-hidden bg-navy text-white">
        <div className="relative mx-auto max-w-4xl px-5 py-12 sm:px-8 sm:py-14">
          <div className="text-xs text-white/55">
            <Breadcrumbs
              items={[
                { label: 'Home', href: '/' },
                { label: policy.title },
              ]}
            />
          </div>
          <Badge tone="gold">Legal</Badge>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">{policy.title}</h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/70 sm:text-base">
            {policy.summary}
          </p>
          <p className="mt-4 text-xs text-white/50">
            Last updated: <time dateTime={policy.updatedAt}>{formatDate(policy.updatedAt)}</time>
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-5 py-12 sm:px-8">
        <div className="grid gap-10 lg:grid-cols-[200px_1fr] lg:items-start">
          <nav aria-label="Policies" className="rounded-2xl border border-slate-200/80 bg-white p-4 lg:sticky lg:top-24">
            <p className="px-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Policies
            </p>
            <ul className="mt-2 space-y-1">
              {POLICIES.map((item) => (
                <li key={item.slug}>
                  <Link
                    to={`/${item.slug}`}
                    aria-current={item.slug === policy.slug ? 'page' : undefined}
                    className={[
                      'block rounded-lg px-3 py-2 text-sm transition-colors',
                      item.slug === policy.slug
                        ? 'bg-navy text-white'
                        : 'text-slate-600 hover:bg-canvas hover:text-navy',
                    ].join(' ')}
                  >
                    {item.title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <article className="space-y-8">
            {policy.sections.map((section, index) => (
              <section key={section.heading} aria-labelledby={`policy-section-${index}`}>
                <h2
                  id={`policy-section-${index}`}
                  className="text-lg font-semibold tracking-tight text-navy sm:text-xl"
                >
                  {section.heading}
                </h2>
                <div className="mt-3 space-y-3">
                  {section.paragraphs.map((paragraph) => (
                    <p key={paragraph} className="text-[15px] leading-7 text-slate-700">
                      {paragraph}
                    </p>
                  ))}
                </div>
                {section.bullets && section.bullets.length > 0 ? (
                  <ul className="mt-4 space-y-2 rounded-2xl border border-slate-200/80 bg-canvas p-5">
                    {section.bullets.map((item) => (
                      <li key={item} className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-700">
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </section>
            ))}

            <p className="border-t border-slate-200 pt-6 text-xs leading-relaxed text-slate-500">
              Questions about this page? Write to{' '}
              <a href="mailto:hello@landsadda.com" className="font-medium text-navy underline underline-offset-2">
                hello@landsadda.com
              </a>
              .
            </p>
          </article>
        </div>
      </section>
    </>
  );
}
