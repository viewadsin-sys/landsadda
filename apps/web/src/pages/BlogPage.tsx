import { ArrowRight, BookOpen, Clock } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Seo } from '../components/seo/Seo';
import { PageHero, SectionHeading } from '../components/ui/States';
import { appConfig } from '../config/env';
import { sortedBlogPosts } from '../features/blog/content';
import { formatDate } from '../lib/format';
import { articleStructuredData, breadcrumbStructuredData, webPageStructuredData, type PageMeta } from '../lib/seo';

export function BlogPage() {
  const posts = useMemo(() => sortedBlogPosts(), []);
  const [featured, ...rest] = posts;

  const meta = useMemo<PageMeta>(() => {
    const description =
      'Practical guides on buying plots, checking approvals, comparing locations and investing in Hyderabad and Telangana real estate.';
    return {
      title: 'Property Guides and Insights for Hyderabad and Telangana | LANDSADDA Blog',
      description,
      path: '/blog',
      jsonLd: [
        breadcrumbStructuredData(
          [
            { name: 'Home', path: '/' },
            { name: 'Blog', path: '/blog' },
          ],
          appConfig.siteUrl,
        ),
        webPageStructuredData('LANDSADDA Blog', description, '/blog', appConfig.siteUrl),
        ...(featured ? [articleStructuredData(featured, appConfig.siteUrl)] : []),
      ],
    };
  }, [featured]);

  return (
    <>
      <Seo meta={meta} />
      <PageHero
        eyebrow="LANDSADDA journal"
        title="Guides for confident property decisions"
        description="Plain-language articles on approvals, documents, locations and buying a first plot in Telangana. Written for buyers, not for sales brochures."
      />

      <section className="mx-auto max-w-7xl px-5 py-12 sm:px-8 lg:px-10">
        {featured ? (
          <article className="grid overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm lg:grid-cols-[1.1fr_1fr]">
            <div className="hero-grid relative flex min-h-[220px] flex-col justify-between bg-gradient-to-br from-navy via-navy-800 to-navy-900 p-8 text-white">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-gold/40 bg-gold/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-gold-light">
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  Featured guide
                </span>
                <p className="mt-6 text-xs font-semibold uppercase tracking-[0.2em] text-white/45">
                  {featured.category}
                </p>
                <h2 className="mt-2 text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">
                  {featured.title}
                </h2>
              </div>
              <p className="mt-8 flex items-center gap-2 text-xs text-white/55">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {featured.readingMinutes} min read · {formatDate(featured.publishedAt)}
              </p>
            </div>

            <div className="flex flex-col justify-center p-7 sm:p-9">
              <p className="text-sm leading-relaxed text-slate-600 sm:text-base">{featured.excerpt}</p>
              <div className="mt-6">
                <Link
                  to={`/blog/${featured.slug}`}
                  className="inline-flex items-center gap-2 rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-navy-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2"
                >
                  Read the guide
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </article>
        ) : null}

        <div className="mt-14">
          <SectionHeading
            eyebrow="Latest articles"
            title="More from the journal"
            description="Short, practical reads to help you compare properties and ask better questions."
          />

          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {rest.map((post) => (
              <article
                key={post.slug}
                className="flex h-full flex-col rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-navy/20 hover:shadow-md"
              >
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <span className="rounded-full bg-navy/5 px-2.5 py-1 text-navy">{post.category}</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    {post.readingMinutes} min
                  </span>
                </div>
                <h3 className="mt-4 text-lg font-semibold leading-snug text-navy">
                  <Link to={`/blog/${post.slug}`} className="hover:underline hover:underline-offset-4">
                    {post.title}
                  </Link>
                </h3>
                <p className="mt-3 flex-1 text-sm leading-relaxed text-slate-600">{post.excerpt}</p>
                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500">
                  <time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time>
                  <Link
                    to={`/blog/${post.slug}`}
                    className="inline-flex items-center gap-1.5 font-semibold text-navy hover:text-navy-800"
                  >
                    Read article
                    <ArrowRight className="h-3.5 w-3.5 text-gold" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
