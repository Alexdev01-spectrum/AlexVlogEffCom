# A Life of an ICT Student

A small, fast, dependency-light static blog. Posts are Markdown files; a ~400-line Node script turns them into plain HTML.

**Live:** https://alex-ict-student-blog.onrender.com/

## Write a post

```bash
npm run new "My post title"      # creates src/posts/YYYY-MM-DD-my-post-title.md (as a draft)
```

Edit the file, remove `draft: true`, commit and push. Render rebuilds automatically.

### Front matter

```yaml
---
title: My post title          # required
date: 2026-12-20              # required (YYYY-MM-DD)
summary: One or two sentences for the posts list and link previews.   # required
tags: [learning, projects]    # optional → /tags/<tag>/ pages
cover: /images/my-photo       # optional, see "Images"
coverAlt: Describe the photo
coverCaption: Optional caption
updated: 2026-12-22           # optional
draft: true                   # hidden from the site until removed
---
```

Markdown supports headings (`##` get anchor links), lists, links, quotes, code blocks and images.

### Images

Put a photo in `public/images/` as four files (800 px and 1600 px wide, WebP + JPEG):

```
my-photo-800.webp  my-photo-1600.webp  my-photo-800.jpg  my-photo-1600.jpg
```

Then use it without an extension: `![Alt text](/images/my-photo "Optional caption")` or `cover: /images/my-photo`.
The build fails with a clear message if a variant is missing.

## Develop

```bash
npm install
npm run dev        # build + serve dist/ on http://localhost:8000
```

`INCLUDE_DRAFTS=1 npm run build` also builds drafts.

## What you get

- Home, posts archive grouped by year, post pages with previous/next, tag pages, 404
- RSS (`/feed.xml`), `sitemap.xml`, `robots.txt`, canonical URLs, Open Graph/Twitter cards, JSON-LD
- Dark/light theme (follows the OS, saved toggle), reading-progress bar, scroll reveals
- Accessible: skip link, focus styles, landmarks, `aria-current`, `prefers-reduced-motion`
- Responsive WebP/JPEG images, print styles, works without JavaScript

## Structure

```
src/posts/        Markdown posts
public/           copied as-is to dist/ (css/, js/, images/)
scripts/build.mjs the generator (templates + markdown)
scripts/new-post.mjs
render.yaml       Render config: npm ci && npm run build → publish dist/
```

## Deploy (Render)

Static Site connected to this repo: build command `npm ci && npm run build`, publish directory `dist` (already set in `render.yaml`).
