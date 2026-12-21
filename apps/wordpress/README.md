# LANDSADDA WordPress (headless blog)

This app folder is reserved for Sprint 7: **Headless WordPress Integration**.

Planned setup:

- WordPress runs at `https://cms.landsadda.com` with its own MySQL database, separate from the LANDSADDA application database.
- WordPress is used only for blogs and editorial content.
- The React site reads posts, categories, tags, authors, featured images, excerpts and SEO fields through the WordPress REST API (`/wp-json/wp/v2`).
- The public blog lives at `https://landsadda.com/blog/`. The CMS host must send `noindex` for public post views so blog content is not indexed twice.
- Article structured data, canonical URLs, related posts, pagination and social sharing are rendered by the React/SSR layer.

No WordPress code or database is included in Sprint 1. Environment variables reserved for this work are listed in the root `.env.example`.
