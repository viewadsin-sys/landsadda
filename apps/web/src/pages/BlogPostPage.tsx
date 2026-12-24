import { ArrowLeft, ArrowRight, CalendarDays, Clock, UserRound } from 'lucide-react';
import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Seo } from '../components/seo/Seo';
import { Badge, Breadcrumbs } from '../components/ui/States';
import { appConfig } from '../config/env';
import { getBlogPost } from '../features/blog/content';
import { formatDate, metaDescription } from '../lib/format';
import {
  articleStructuredData,
  breadcrumbStructuredData,
  type PageMeta,
} from '../lib/seo';
import { buttonPrimary, buttonSecondary } from '../lib/styles';
import { NotFoundPage } from './NotFoundPage';

export function BlogPostPage() {
  const { slug } = useParams<{ slug: string }>();
  const post = slug ? getBlogPost(slug) : undefined;

  const meta = useMemo<PageMeta>(() => {
    if (!post) {
      return {
        title: 'Article not found | LANDSADDA Blog',
        description: 'The article you requested could not be found.',
        path: slug ? `/blog/${slug}` : '/blog',
        robots: 'noindex,follow',
        noCanonical: true,
        status: 404,
      };
    }

    return {
      title: `${post.title} | LANDSADDA Blog`,
      description: metaDescription(post.excerpt),
      path: `/blog/${post.slug}`,
      type: 'article',
      jsonLd: [
        breadcrumbStructuredData(
          [
            { name: 'Home', path: '/' },
            { name: 'Blog', path: '/blog' },
            { name: post.title, path: `/blog/${post.slug}` },
          ],
          appConfig.siteUrl,
        ),
        articleStructuredData(post, appConfig.siteUrl),
      ],
    };
  }, [post, slug]);

  if (!post) {
    return (
      <NotFoundPage
        title="Article not found"
        message="This article may have moved or the link is incomplete. Read the latest guides on the LANDSADDA blog."
      />
    );
  }

  return (
    <>
      <Seo meta={meta} />

      <article className="bg-white">
        <header className="hero-grid relative overflow-hidden bg-navy text-white">
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-gold/10 blur-3xl" aria-hidden="true" />
          <div className="relative mx-auto max-w-3xl px-5 py-12 sm:px-8 sm:py-16">
            <div className="text-xs text-white/55">
              <Breadcrumbs
                items={[
                  { label: 'Home', href: '/' },
                  { label: 'Blog', href: '/blog' },
                  { label: post.title },
                ]}
              />
            </div>

            <div className="mt-6">
              <Badge tone="gold">{post.category}</Badge>
            </div>

            <h1 className="mt-4 text-3xl font-semibold leading-tight tracking-tight sm:text-4xl lg:text-[2.75rem]">
              {post.title}
            </h1>

            <p className="mt-4 text-base leading-relaxed text-white/70 sm:text-lg">{post.excerpt}</p>

            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-white/60">
              <span className="inline-flex items-center gap-1.5">
                <UserRound className="h-3.5 w-3.5 text-gold-light" aria-hidden="true" />
                {post.author}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="h-3.5 w-3.5 text-gold-light" aria-hidden="true" />
                <time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-gold-light" aria-hidden="true" />
                {post.readingMinutes} min read
              </span>
            </div>
          </div>
        </header>

        <div className="mx-auto max-w-3xl px-5 py-12 sm:px-8 sm:py-14">
          <div className="space-y-9">
            {post.sections.map((section, index) => (
              <section key={section.heading} aria-labelledby={`section-${index}`}>
                <h2
                  id={`section-${index}`}
                  className="text-xl font-semibold tracking-tight text-navy sm:text-2xl"
                >
                  {section.heading}
                </h2>
                <div className="mt-3 space-y-4">
                  {section.paragraphs.map((paragraph) => (
                    <p key={paragraph} className="text-[15px] leading-7 text-slate-700 sm:text-base">
                      {paragraph}
                    </p>
                  ))}
                </div>
                {section.bullets && section.bullets.length > 0 ? (
                  <ul className="mt-4 space-y-2.5 rounded-2xl border border-slate-200/80 bg-canvas p-5">
                    {section.bullets.map((item) => (
                      <li key={item} className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-700 sm:text-[15px]">
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </section>
            ))}
          </div>

          {post.relatedLinks && post.relatedLinks.length > 0 ? (
            <aside className="mt-12 rounded-2xl border border-slate-200/80 bg-canvas p-6">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                Keep exploring
              </h2>
              <div className="mt-4 flex flex-wrap gap-3">
                {post.relatedLinks.map((link) => (
                  <Link key={link.href} to={link.href} className={buttonSecondary + ' px-4 py-2.5 text-sm'}>
                    {link.label}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                ))}
              </div>
            </aside>
          ) : null}

          <div className="mt-10 flex flex-col gap-4 border-t border-slate-200 pt-8 sm:flex-row sm:items-center sm:justify-between">
            <Link
              to="/blog"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy hover:underline"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to all articles
            </Link>
            <Link to="/properties" className={buttonPrimary}>
              Browse properties
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <p className="mt-8 text-xs leading-relaxed text-slate-500">
            This article gives general guidance only and is not legal or investment advice. Verify
            approvals, title documents and project details with the concerned authority and a
            qualified professional before you pay any amount.
          </p>
        </div>
      </article>
    </>
  );
}
