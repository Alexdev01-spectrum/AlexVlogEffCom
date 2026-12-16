# A Life of an ICT Student

A personal, reflective blog page about learning and growing as an ICT student.

Built with plain HTML, CSS, and a little vanilla JavaScript — no frameworks.

## Features

- Editorial dark design with a light theme (follows the OS, with a saved manual toggle)
- Two-column hero, window-framed photo, principles strip, numbered chapters, pull quote
- Reading-progress bar, frosted sticky header, scrollspy nav (IntersectionObserver)
- Staggered scroll reveals and cursor-spotlight cards (hover devices only)
- Accessible: skip link, focus styles, `aria-current`, semantic landmarks, `prefers-reduced-motion`
- Responsive WebP/JPEG images, Open Graph preview, favicon, print styles
- Works without JavaScript

## Project structure

```
index.html        markup + meta
css/style.css     tokens → base → layout → components → motion → a11y
js/main.js        theme, scroll UI, scrollspy, reveal, spotlight
images/           responsive photos + share image
render.yaml       Render static-site config (cache + security headers)
```

## Run locally

Run `python3 -m http.server` in this folder and open http://localhost:8000 (or just open `index.html`).

## Photos

The page uses two photos in `images/`, each exported at 800px and 1600px wide (WebP + JPEG fallback):

- `ict-lab-code-*` — working on the laptop
- `ict-lab-phone-*` — using the phone in the lab
- `og-cover.jpg` — 1200×630 share preview

## Deploy on Render

Create a **Static Site** connected to this repository:

- Build command: leave blank
- Publish directory: `.`

That’s it.