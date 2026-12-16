/* Static blog builder.
   src/posts/*.md  +  public/  →  dist/
   Run with: npm run build */
import fs from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import matter from "gray-matter";
import { Marked } from "marked";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC_POSTS = path.join(ROOT, "src", "posts");
const PUBLIC = path.join(ROOT, "public");
const DIST = path.join(ROOT, "dist");
const INCLUDE_DRAFTS = process.env.INCLUDE_DRAFTS === "1";

const SITE = {
  url: "https://alex-ict-student-blog.onrender.com",
  title: "A Life of an ICT Student",
  short: "ICT Student",
  description: "A personal look at learning, growing, and finding inspiration as an ICT student.",
  ogImage: "/images/og-cover.jpg",
};

/* ---------- helpers ---------- */
const esc = (s = "") =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const slugify = (s) =>
  String(s)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const stripTags = (html) => html.replace(/<[^>]+>/g, "");
const abs = (p) => (/^https?:\/\//.test(p) ? p : SITE.url + p);
const fmtDate = (d) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(d);
const isoDate = (d) => d.toISOString().slice(0, 10);
const readingMinutes = (text) => Math.max(1, Math.round(text.split(/\s+/).filter(Boolean).length / 200));
const jsonLd = (obj) =>
  `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, "\\u003c")}</script>`;

/* ---------- responsive images ---------- */
// A markdown/frontmatter image like "/images/ict-lab-code" (no extension) expands to
// <picture> using ict-lab-code-800/1600 .webp + .jpg from public/images.
const imageSizes = "(min-width: 860px) 720px, 100vw";

function assertImageSet(base) {
  for (const f of ["-800.webp", "-1600.webp", "-800.jpg", "-1600.jpg"]) {
    const file = path.join(PUBLIC, `${base}${f}`);
    if (!existsSync(file)) throw new Error(`Missing image variant: public${base}${f}`);
  }
}

function picture(base, alt, { sizes = imageSizes, lazy = true, priority = false } = {}) {
  assertImageSet(base);
  return `<picture>
    <source type="image/webp" srcset="${base}-800.webp 800w, ${base}-1600.webp 1600w" sizes="${sizes}">
    <img src="${base}-1600.jpg" srcset="${base}-800.jpg 800w, ${base}-1600.jpg 1600w" sizes="${sizes}" alt="${esc(alt)}" width="1600" height="900" ${
      priority ? 'fetchpriority="high"' : lazy ? 'loading="lazy"' : ""
    } decoding="async">
  </picture>`;
}

/* ---------- markdown ---------- */
const marked = new Marked({
  gfm: true,
  renderer: {
    heading({ tokens, depth }) {
      const inner = this.parser.parseInline(tokens);
      if (depth < 2 || depth > 3) return `<h${depth}>${inner}</h${depth}>\n`;
      const id = slugify(stripTags(inner));
      return `<h${depth} id="${id}"><a class="anchor" href="#${id}" aria-label="Link to this section">#</a>${inner}</h${depth}>\n`;
    },
    paragraph({ tokens }) {
      const inner = this.parser.parseInline(tokens);
      return tokens.length === 1 && tokens[0].type === "image" ? inner : `<p>${inner}</p>\n`;
    },
    image({ href, title, text }) {
      const media = /^\/images\/[\w-]+$/.test(href)
        ? picture(href, text)
        : `<img src="${esc(href)}" alt="${esc(text)}" loading="lazy" decoding="async">`;
      return `<figure class="card card--figure"><div class="card__media">${media}</div>${
        title ? `<figcaption>${esc(title)}</figcaption>` : ""
      }</figure>\n`;
    },
    link({ href, title, tokens }) {
      const inner = this.parser.parseInline(tokens);
      const external = /^https?:\/\//.test(href) && !href.startsWith(SITE.url);
      return `<a href="${esc(href)}"${title ? ` title="${esc(title)}"` : ""}${external ? ' rel="noopener noreferrer"' : ""}>${inner}</a>`;
    },
  },
});

/* ---------- load posts ---------- */
async function loadPosts() {
  const files = (await fs.readdir(SRC_POSTS)).filter((f) => f.endsWith(".md") && !f.startsWith("_"));
  const posts = [];
  for (const file of files) {
    const raw = await fs.readFile(path.join(SRC_POSTS, file), "utf8");
    const { data, content } = matter(raw);
    for (const k of ["title", "date", "summary"]) {
      if (!data[k]) throw new Error(`${file}: missing front matter "${k}"`);
    }
    if (data.draft && !INCLUDE_DRAFTS) continue;
    const date = new Date(data.date);
    if (Number.isNaN(date.getTime())) throw new Error(`${file}: invalid date "${data.date}"`);
    const slug = data.slug || slugify(file.replace(/^\d{4}-\d{2}-\d{2}-/, "").replace(/\.md$/, ""));
    const html = marked.parse(content);
    posts.push({
      slug,
      url: `/posts/${slug}/`,
      title: String(data.title),
      summary: String(data.summary),
      date,
      updated: data.updated ? new Date(data.updated) : null,
      tags: (data.tags || []).map(String),
      cover: data.cover || null,
      coverAlt: data.coverAlt || "",
      coverCaption: data.coverCaption || "",
      minutes: readingMinutes(stripTags(html)),
      html,
    });
  }
  const slugs = new Set();
  for (const p of posts) {
    if (slugs.has(p.slug)) throw new Error(`Duplicate post slug: ${p.slug}`);
    slugs.add(p.slug);
  }
  return posts.sort((a, b) => b.date - a.date);
}

/* ---------- shared template pieces ---------- */
const icon = {
  arrow: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`,
  down: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg>`,
};

const NAV = [
  { href: "/", label: "Home" },
  { href: "/enzo/", label: "Enzo" },
  { href: "/jef/", label: "Jef" },
  { href: "/posts/", label: "Posts" },
];

function header(current) {
  const links = NAV.map((n) => {
    const on = n.href === "/" ? current === "/" : current.startsWith(n.href) || (n.href === "/posts/" && current.startsWith("/tags/"));
    return `<a href="${n.href}"${on ? ' aria-current="page"' : ""}>${n.label}</a>`;
  }).join("\n      ");
  return `<header class="site-header" id="header">
  <div class="wrap site-header__inner">
    <a class="brand" href="/" aria-label="${esc(SITE.title)} — home">
      <span class="brand__mark" aria-hidden="true">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/></svg>
      </span>
      <span class="brand__text">${esc(SITE.short)}</span>
    </a>
    <nav class="nav" aria-label="Main">
      ${links}
    </nav>
    <button class="icon-btn theme-toggle" id="themeToggle" type="button" aria-label="Switch theme" aria-pressed="false">
      <svg class="moon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>
      <svg class="sun" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>
    </button>
  </div>
</header>`;
}

const footer = () => `<footer class="wrap site-footer">
  <span>${esc(SITE.title)} · Made from real moments · ${new Date().getFullYear()}</span>
  <nav class="footer-links" aria-label="Footer">
    <a href="/posts/">All posts</a>
    <a href="/feed.xml">RSS</a>
  </nav>
</footer>
<button class="icon-btn to-top" id="toTop" type="button" aria-label="Back to top">
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 15l-6-6-6 6"/></svg>
</button>`;

function layout({ title, description, path: urlPath, main, type = "website", image = SITE.ogImage, imageSize = [1200, 630], extraHead = "", noindex = false }) {
  const fullTitle = urlPath === "/" ? SITE.title : `${title} · ${SITE.title}`;
  const canonical = SITE.url + urlPath;
  return `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#06080c">
<meta name="color-scheme" content="dark light">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${canonical}">
${noindex ? '<meta name="robots" content="noindex">\n' : ""}<link rel="alternate" type="application/rss+xml" title="${esc(SITE.title)}" href="/feed.xml">
<script>
(function () {
  var d = document.documentElement, t = null;
  d.classList.add("js");
  try { t = localStorage.getItem("theme"); } catch (e) {}
  if (!t) t = matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  d.dataset.theme = t;
})();
</script>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%2305070b'/%3E%3Cpath d='M22 24l-10 8 10 8M42 24l10 8-10 8M35 20l-6 24' fill='none' stroke='%2364e0d0' stroke-width='4' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E">
<meta property="og:site_name" content="${esc(SITE.title)}">
<meta property="og:type" content="${type}">
<meta property="og:title" content="${esc(title === SITE.title ? SITE.title : title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${abs(image)}">
<meta property="og:image:width" content="${imageSize[0]}">
<meta property="og:image:height" content="${imageSize[1]}">
<meta name="twitter:card" content="summary_large_image">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/css/style.css">
${extraHead}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<div class="ambient" aria-hidden="true"></div>
<div class="progress" id="progress" aria-hidden="true"></div>
${header(urlPath)}
<main id="main">
${main}
</main>
${footer()}
<script src="/js/main.js" defer></script>
</body>
</html>
`;
}

const tagList = (tags) =>
  tags.length
    ? `<ul class="tags" role="list">${tags.map((t) => `<li><a class="tag" href="/tags/${slugify(t)}/">${esc(t)}</a></li>`).join("")}</ul>`
    : "";

const metaLine = (p) =>
  `<p class="meta"><time datetime="${isoDate(p.date)}">${fmtDate(p.date)}</time><span>${p.minutes} min read</span></p>`;

function postCard(p, featured = false) {
  return `<article class="card post-card${featured ? " post-card--featured" : ""} reveal">
  ${
    p.cover
      ? `<div class="post-card__media">${picture(p.cover, p.coverAlt, {
          sizes: featured ? "(min-width: 860px) 600px, 100vw" : "(min-width: 760px) 360px, 100vw",
        })}</div>`
      : ""
  }
  <div class="post-card__body">
    ${metaLine(p)}
    <h3 class="post-card__title"><a href="${p.url}">${esc(p.title)}</a></h3>
    <p class="post-card__summary">${esc(p.summary)}</p>
    ${tagList(p.tags)}
  </div>
</article>`;
}

/* ---------- pages ---------- */
function homePage(posts) {
  const latest = posts[0];
  const grid = posts.slice(0, 6);
  const main = `<section class="hero wrap" id="top">
  <div class="hero__copy">
    <p class="chip reveal"><span class="chip__dot" aria-hidden="true"></span>Learning · Growing · Creating</p>
    <h1 class="reveal" style="--d:1">A Life of an <em>ICT</em> Student</h1>
    <p class="hero__intro reveal" style="--d:2">Every day brings something new to learn. Between the screens, lessons, and little challenges, I'm discovering what I'm capable of, one step at a time.</p>
    <div class="hero__actions reveal" style="--d:3">
      ${latest ? `<a class="btn btn--primary" href="${latest.url}">Read the latest ${icon.arrow}</a>` : ""}
      <a class="btn btn--ghost" href="/posts/">Browse all posts</a>
    </div>
  </div>
  <figure class="window card reveal" style="--d:4">
    <div class="window__bar" aria-hidden="true">
      <span class="window__dots"><i></i><i></i><i></i></span>
      <span class="window__title">~/ict-laboratory/today</span>
    </div>
    <div class="window__media">${picture("/images/ict-lab-code", "ICT student working on a laptop in the computer laboratory", {
      sizes: "(min-width: 1020px) 560px, 100vw",
      priority: true,
    })}</div>
    <figcaption class="window__caption">A day of learning in the ICT laboratory</figcaption>
  </figure>
</section>

<div class="wrap">
  <ul class="principles reveal" role="list">
    <li class="principle"><span class="principle__num">01</span><span class="principle__title">Show up</span><span class="principle__text">What matters is showing up.</span></li>
    <li class="principle"><span class="principle__num">02</span><span class="principle__title">Stay curious</span><span class="principle__text">Learning can happen anywhere.</span></li>
    <li class="principle"><span class="principle__num">03</span><span class="principle__title">Try again</span><span class="principle__text">A little more than I understood yesterday.</span></li>
  </ul>
</div>


<section class="section wrap people-section" aria-labelledby="people-title">
  <div class="section-head reveal">
    <div><p class="eyebrow">People &amp; passions</p><h2 id="people-title">Stories beyond the classroom</h2></div>
    <span class="section-note">Three perspectives. One blog.</span>
  </div>
  <div class="people-grid">
    <a class="person-card person-card--enzo reveal" href="/enzo/">
      <img src="/images/enzo/Messenger_creation_59DA331C-D284-406C-9BE3-37642598EF24.jpeg" alt="Enzo playing pickleball on court" loading="lazy">
      <span class="person-card__shade"></span><span class="person-card__copy"><small>SPORTS · PICKLEBALL</small><strong>Enzo</strong><span>On court, in the moment <b>↗</b></span></span>
    </a>
    <a class="person-card person-card--jef reveal" href="/jef/">
      <img src="/images/jef/Messenger_creation_6BBA6708-EC09-492B-9EDB-702E8DB1FD45.jpeg" alt="Mobile Legends gameplay on a phone" loading="lazy">
      <span class="person-card__shade"></span><span class="person-card__copy"><small>GAMING · MOBILE LEGENDS</small><strong>Jef</strong><span>Game on, one match at a time <b>↗</b></span></span>
    </a>
  </div>
</section>

<section class="section wrap" aria-labelledby="latest-title">
  <div class="section-head reveal">
    <h2 id="latest-title">Latest posts</h2>
    <a class="link-arrow" href="/posts/">All posts ${icon.arrow}</a>
  </div>
  <div class="post-grid">
    ${grid.map((p, i) => postCard(p, i === 0)).join("\n")}
  </div>
</section>

<section class="wrap">
  <div class="closing reveal">
    <p class="closing__kicker">The journey</p>
    <p class="closing__text">I may still have a lot to learn, but every challenge is helping me grow. This is only one part of my journey, and I'm looking forward to what comes next.</p>
    <div class="closing__actions">
      <span class="chip"><span class="chip__dot" aria-hidden="true"></span>Still learning · Still growing</span>
      <a class="btn btn--ghost" href="/feed.xml">Subscribe via RSS</a>
    </div>
  </div>
</section>`;
  return layout({
    title: SITE.title,
    description: SITE.description,
    path: "/",
    main,
    extraHead: jsonLd({ "@context": "https://schema.org", "@type": "Blog", name: SITE.title, description: SITE.description, url: SITE.url }),
  });
}

function postsPage(posts, tagCounts) {
  const byYear = new Map();
  for (const p of posts) {
    const y = p.date.getUTCFullYear();
    if (!byYear.has(y)) byYear.set(y, []);
    byYear.get(y).push(p);
  }
  const years = [...byYear.entries()]
    .map(
      ([year, list]) => `<section class="archive-year" aria-labelledby="y${year}">
  <h2 id="y${year}" class="archive-year__title">${year}</h2>
  <ul class="archive-list" role="list">
    ${list
      .map(
        (p) => `<li class="archive-item">
      <time datetime="${isoDate(p.date)}">${new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(p.date)}</time>
      <div>
        <h3><a href="${p.url}">${esc(p.title)}</a></h3>
        <p>${esc(p.summary)}</p>
        <p class="meta"><span>${p.minutes} min read</span></p>
      </div>
    </li>`
      )
      .join("\n    ")}
  </ul>
</section>`
    )
    .join("\n");
  const tags = [...tagCounts.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  const main = `<header class="page-head wrap">
  <p class="eyebrow">Archive</p>
  <h1>All posts</h1>
  <p class="page-head__lede">${posts.length} ${posts.length === 1 ? "post" : "posts"} about learning, growing, and life as an ICT student.</p>
  ${
    tags.length
      ? `<ul class="tags" role="list" aria-label="Browse by tag">${tags
          .map(([t, n]) => `<li><a class="tag" href="/tags/${slugify(t)}/">${esc(t)} <span>${n}</span></a></li>`)
          .join("")}</ul>`
      : ""
  }
</header>
<div class="wrap archive">
${years}
</div>`;
  return layout({ title: "All posts", description: `Every post on ${SITE.title}.`, path: "/posts/", main });
}

function tagPage(tag, list) {
  const main = `<header class="page-head wrap">
  <p class="eyebrow">Tag</p>
  <h1>${esc(tag)}</h1>
  <p class="page-head__lede">${list.length} ${list.length === 1 ? "post" : "posts"} tagged “${esc(tag)}”. <a class="link-inline" href="/posts/">See all posts</a></p>
</header>
<section class="wrap section section--flush">
  <div class="post-grid">
    ${list.map((p) => postCard(p)).join("\n")}
  </div>
</section>`;
  return layout({
    title: `Posts tagged “${tag}”`,
    description: `Posts tagged ${tag} on ${SITE.title}.`,
    path: `/tags/${slugify(tag)}/`,
    main,
  });
}

function postPage(p, newer, older) {
  const ld = jsonLd({
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: p.title,
    description: p.summary,
    datePublished: isoDate(p.date),
    dateModified: isoDate(p.updated || p.date),
    mainEntityOfPage: SITE.url + p.url,
    ...(p.cover ? { image: abs(`${p.cover}-1600.jpg`) } : {}),
    publisher: { "@type": "Organization", name: SITE.title },
  });
  const pager =
    newer || older
      ? `<nav class="pager" aria-label="More posts">
  ${older ? `<a class="prev" href="${older.url}" rel="prev"><small>← Older</small><strong>${esc(older.title)}</strong></a>` : "<span></span>"}
  ${newer ? `<a class="next" href="${newer.url}" rel="next"><small>Newer →</small><strong>${esc(newer.title)}</strong></a>` : ""}
</nav>`
      : "";
  const main = `<article class="wrap article">
  <header class="article__head">
    <a class="back" href="/posts/">← All posts</a>
    ${tagList(p.tags)}
    <h1>${esc(p.title)}</h1>
    <p class="page-head__lede">${esc(p.summary)}</p>
    ${metaLine(p)}
  </header>
  ${
    p.cover
      ? `<figure class="card card--figure article__cover"><div class="card__media">${picture(p.cover, p.coverAlt, {
          sizes: "(min-width: 860px) 720px, 100vw",
          priority: true,
        })}</div>${p.coverCaption ? `<figcaption>${esc(p.coverCaption)}</figcaption>` : ""}</figure>`
      : ""
  }
  <div class="prose">
${p.html}
  </div>
  ${pager}
</article>`;
  return layout({
    title: p.title,
    description: p.summary,
    path: p.url,
    main,
    type: "article",
    image: p.cover ? `${p.cover}-1600.jpg` : SITE.ogImage,
    imageSize: p.cover ? [1600, 900] : [1200, 630],
    extraHead: ld,
  });
}

function notFoundPage() {
  const main = `<header class="page-head wrap">
  <p class="eyebrow">404</p>
  <h1>That page wandered off.</h1>
  <p class="page-head__lede">The link may be broken, or the post may have moved. Everything is still on the home page.</p>
  <div class="hero__actions"><a class="btn btn--primary" href="/">Back home ${icon.arrow}</a><a class="btn btn--ghost" href="/posts/">Browse posts</a></div>
</header>`;
  return layout({ title: "Page not found", description: "Page not found.", path: "/404.html", main, noindex: true });
}


/* ---------- featured people pages ---------- */
function personPage({ name, category, title, summary, intro, images, path: pagePath, accent }) {
  const gallery = images.map((item, index) => `<figure class="person-gallery__item reveal">
    <img src="${item.src}" alt="${esc(item.alt)}" loading="lazy" decoding="async">
    <figcaption><span>0${index + 1}</span>${esc(item.caption)}</figcaption>
  </figure>`).join("");
  const main = `<article class="person-page person-page--${accent}">
    <header class="person-hero wrap">
      <div class="person-hero__copy">
        <a class="back" href="/">← Back to the blog</a>
        <p class="eyebrow">${esc(category)}</p>
        <h1>${esc(title)} <em>${esc(name)}.</em></h1>
        <p class="page-head__lede">${esc(summary)}</p>
        <div class="person-hero__meta"><span>FEATURED STORY</span><span>PHOTO JOURNAL</span></div>
      </div>
      <div class="person-hero__image">
        <img src="${images[0].src}" alt="${esc(images[0].alt)}" fetchpriority="high">
        <span class="person-hero__image-label">${esc(category)}</span>
      </div>
    </header>
    <section class="wrap person-story">
      <div class="person-story__intro"><p class="eyebrow">The story</p><h2>${esc(name)}’s world, in a few frames.</h2></div>
      <div class="person-story__body"><p>${esc(intro)}</p><p>These moments capture the energy, focus, and enjoyment that come with spending time doing what you love.</p></div>
    </section>
    <section class="wrap person-gallery" aria-label="${esc(name)} photo gallery">${gallery}</section>
    <div class="wrap person-end"><span>END OF FEATURE</span><a class="link-arrow" href="/">Explore more stories ${icon.arrow}</a></div>
  </article>`;
  return layout({ title: `${name} · ${category}`, description: summary, path: pagePath, main, image: images[0].src, imageSize: [1200, 1600] });
}

function enzoPage() {
  return personPage({
    name: "Enzo", category: "Sports · Pickleball", title: "The game is better",
    summary: "A look at Enzo’s pickleball moments, from quick footwork to the focus behind every shot.",
    intro: "Pickleball brings movement, timing, and a little friendly competition together. Enzo’s photos catch the action on court and the atmosphere around the game.",
    path: "/enzo/", accent: "court",
    images: [
      { src: "/images/enzo/Messenger_creation_59DA331C-D284-406C-9BE3-37642598EF24.jpeg", alt: "Enzo playing pickleball while others watch from the sidelines", caption: "A rally in motion" },
      { src: "/images/enzo/Messenger_creation_74A3AFAA-2330-47DF-8B6F-CCFEDCE10036.jpeg", alt: "Enzo reaching to play the ball on the pickleball court", caption: "Eyes on the ball" }
    ]
  });
}

function jefPage() {
  return personPage({
    name: "Jef", category: "Gaming · Mobile Legends", title: "One more match",
    summary: "A late-night gaming moment with Mobile Legends on screen and the next match waiting.",
    intro: "For Jef, mobile gaming is a space for strategy, quick decisions, and moments of competition. This snapshot captures a Mobile Legends session in its element.",
    path: "/jef/", accent: "gaming",
    images: [
      { src: "/images/jef/Messenger_creation_6BBA6708-EC09-492B-9EDB-702E8DB1FD45.jpeg", alt: "A phone displaying a Mobile Legends match beside a gaming keyboard", caption: "Game time" }
    ]
  });
}

/* ---------- feeds ---------- */
function feedXml(posts) {
  const absolutize = (html) => html.replace(/(src|href)="\/(?!\/)/g, `$1="${SITE.url}/`);
  const items = posts
    .slice(0, 20)
    .map(
      (p) => `    <item>
      <title>${esc(p.title)}</title>
      <link>${SITE.url}${p.url}</link>
      <guid isPermaLink="true">${SITE.url}${p.url}</guid>
      <pubDate>${p.date.toUTCString()}</pubDate>
      <description>${esc(p.summary)}</description>
      ${p.tags.map((t) => `<category>${esc(t)}</category>`).join("")}
      <content:encoded><![CDATA[${absolutize(p.html).replace(/]]>/g, "]]]]><![CDATA[>")}]]></content:encoded>
    </item>`
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">
  <channel>
    <title>${esc(SITE.title)}</title>
    <link>${SITE.url}/</link>
    <description>${esc(SITE.description)}</description>
    <language>en</language>
    <lastBuildDate>${(posts[0]?.date || new Date()).toUTCString()}</lastBuildDate>
    <atom:link href="${SITE.url}/feed.xml" rel="self" type="application/rss+xml"/>
${items}
  </channel>
</rss>
`;
}

function sitemapXml(urls) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${SITE.url}${u.loc}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ""}</url>`).join("\n")}
</urlset>
`;
}

/* ---------- write ---------- */
async function write(rel, content) {
  const file = path.join(DIST, rel);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, content);
}

async function main() {
  const started = Date.now();
  const posts = await loadPosts();

  await fs.rm(DIST, { recursive: true, force: true });
  await fs.cp(PUBLIC, DIST, { recursive: true });

  const tagMap = new Map();
  for (const p of posts) for (const t of p.tags) {
    if (!tagMap.has(t)) tagMap.set(t, []);
    tagMap.get(t).push(p);
  }
  const tagCounts = new Map([...tagMap].map(([t, l]) => [t, l.length]));

  await write("index.html", homePage(posts));
  await write("enzo/index.html", enzoPage());
  await write("jef/index.html", jefPage());
  await write("posts/index.html", postsPage(posts, tagCounts));
  for (const [i, p] of posts.entries()) await write(`posts/${p.slug}/index.html`, postPage(p, posts[i - 1], posts[i + 1]));
  for (const [tag, list] of tagMap) await write(`tags/${slugify(tag)}/index.html`, tagPage(tag, list));
  await write("404.html", notFoundPage());
  await write("feed.xml", feedXml(posts));
  await write(
    "sitemap.xml",
    sitemapXml([
      { loc: "/", lastmod: posts[0] && isoDate(posts[0].date) },
      { loc: "/enzo/" },
      { loc: "/jef/" },
      { loc: "/posts/", lastmod: posts[0] && isoDate(posts[0].date) },
      ...posts.map((p) => ({ loc: p.url, lastmod: isoDate(p.updated || p.date) })),
      ...[...tagMap.keys()].map((t) => ({ loc: `/tags/${slugify(t)}/` })),
    ])
  );
  await write("robots.txt", `User-agent: *\nAllow: /\n\nSitemap: ${SITE.url}/sitemap.xml\n`);

  console.log(`Built ${posts.length} post(s), ${tagMap.size} tag page(s) in ${Date.now() - started}ms → dist/`);
}

main().catch((err) => {
  console.error("Build failed:", err.message);
  process.exit(1);
});
