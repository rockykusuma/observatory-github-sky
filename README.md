# 🔭 The Observatory

**GitHub's night sky, charted daily.** Every GitHub star is a real star. Watch tonight's brightest repositories, and point the telescope at any month since 2008.

The Observatory reimagines GitHub trending as an astronomical instrument: the fastest-rising repos become the brightest stars in tonight's sky, ranked by stars gained per day and cross-referenced against archival queries over repositories born in each window.

## Features

- **Hero champion** — tonight's brightest repo, front and center.
- **Daily Almanac** — the day's headline trending signal at a glance.
- **Ask the Sky** — natural-language search: "rust cli tools >1k stars this year" becomes a GitHub catalog query via a zero-cost rule-based parser (languages, star ranges, time windows, activity, sort). Shows "understood as" chips so you see exactly how it read you.
- **Sky Chart** — GitHub's official trending signal (stars gained per day).
- **Supernova Watch** — transient-event survey: tonight's star gain vs. each repo's lifetime daily average. Spikes of 10×+ get a proper designation (SN 2026-07-12A), a Δ-magnitude (2.5·log₁₀ ratio), and a classification from Flare to Type Ia.
- **Newborn Stars** — the brightest repositories born in the current window.
- **Deep Field** — long-exposure hidden-gem survey: repos under 400 stars and 90 days old, scored on fork depth, push freshness, and issue traffic — signal before luminosity.
- **Sky Replay** — our own archive of the trending chart, recorded daily: scrub to any recorded night, or press play and watch repos climb and fade.
- **Weekly sky report** — the brightest repos, new supernovae, and languages of each finished week, published every Monday (`?report=latest`).
- **RSS** — `/feed.xml` announces each new supernova (10× or more) the day after it is recorded, plus the weekly report.
- **The Telescope** — an archive you can point at any month back to 2008.
- **This Night in History** — for every year since 2008, the brightest repo born within three nights of tonight's date.
- **The Spectrograph** — point at any `owner/repo` (or GitHub URL): a cumulative star curve built from GitHub's weekly star history, a stellar classification (Protostar → Hypergiant), lifetime star velocity, and vital signs.
- **Eclipse Watch** — head-to-head repo rivalries (Vue vs React, PyTorch vs TensorFlow, Deno vs Node, Zed vs VS Code, or any `owner/repo` pair) with a proportional gap bar, lifetime star velocity, and an extrapolated "eclipse date."
- **Your Sky** — enter any GitHub username: their repos drawn as a personal constellation, combined luminosity, brightest star, and vitals. Share it as a link with its own preview (`/sky/username`), download it, or add it to your profile README.
- **Observer's Log** — a nightly journal entry composed (templated, no LLM) from the night's data: champion, total sky brightening, dominant language.
- **Planetarium mode** — a living sky: a cinematic Night Tour flies through tonight's top five, then hands over a zoomable, pannable 3D dome (wheel/pinch/drag) where depth = repo mass, labels resolve as you zoom, supernovae detonate on the biggest gainers, and shooting stars are repos from further down tonight's chart.
- **Sky Atlas** — sticky scroll-spy navigation across all instruments.
- **Field Notes** — an engineer's notebook overlay (✎ in the masthead) explaining every trick: weekly star history, the NL parser, supernova math, gem scoring, the trending proxy, cache-as-weather.
- **Deep links** — every instrument is shareable: `?ask=rust+cli+tools`, `?scope=owner/repo`, `?sky=2015-03`, `?night=2026-12-26`, `?vs=a/b,c/d`, `?observer=username`.
- **Bring your own token** — optional GitHub PAT (⚙ in the masthead, localStorage only, no scopes needed) lifts rate limits from 10→30 search req/min and 60→5000 core req/hr.

## Tech

- [React 19](https://react.dev/) + [Vite](https://vite.dev/)
- [Framer Motion](https://www.framer.com/motion/) for animation
- Default views served from a saved snapshot, plus client-side `localStorage` caching, to respect GitHub's unauthenticated search rate limit (10 req/min)

## Data sources

Rankings blend the [GitHub Search API](https://docs.github.com/en/rest/search) with the trending page at [github.com/trending](https://github.com/trending). GitHub's trending page has no public API and blocks browser CORS, so it is proxied through the Vite dev server (see `vite.config.js`). In production, replicate this with a serverless rewrite (Vercel/Netlify).

### The nightly recorder

`.github/workflows/record-sky.yml` runs `scripts/record-sky.mjs` four times a day and commits the daily, weekly, and monthly trending charts to the `sky-data` branch (created on the first run). Each run replaces the current UTC day's file, so the last run of the day is the one kept. Each run also saves:

- `snapshot.json`: the default views of the main sections (trending, Newborn Stars, AI Nebula, Deep Field, and the repos behind Supernova Watch, Eclipse Watch, and the Spectrograph). The site uses it while it is under 12 hours old, then asks GitHub live, and falls back to the old copy if GitHub refuses.
- `feed.xml` and `reports/`: the RSS feed and weekly reports, built from finished UTC days only. `api/feed.js` serves the feed with the right content type.
- `nights/MM-DD.json`: This Night in History and the Almanac for that date, redone once a year.

The queries live in `src/catalog.js`, which the site and the recorder share. The site reads the files from `raw.githubusercontent.com`; set `VITE_SKY_DATA_URL` to read them from somewhere else. To record right away, run the workflow by hand from the Actions tab.

### Shareable constellations

`api/sky.js` is a Vercel function that draws the pictures behind `/sky/<username>` links. **Set `GITHUB_TOKEN` in the Vercel project's environment variables** (a fine-grained token with public read-only access and no extra permissions). Without it the function shares GitHub's anonymous rate limit with other sites on Vercel, and pictures will often show "clouds tonight". `npm run dev` serves the same paths locally.

Profile README badge:

```markdown
[![My sky](https://www.gitobservatory.com/sky/USERNAME/badge.svg)](https://www.gitobservatory.com/sky/USERNAME)
```

## Development

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build → dist/
npm run preview  # preview the production build
npm test         # test the recorder, feed, reports, and share function
```

## Deployment note

The `/gh-trending` proxy defined in `vite.config.js` only runs in the Vite dev server. To deploy, add an equivalent rewrite at your host:

- **Vercel** — a `vercel.json` rewrite from `/gh-trending/:path*` to `https://github.com/trending/:path*`.
- **Netlify** — a `netlify.toml` redirect with `status = 200` (proxy) for the same path.

---

*Built under clear skies.*
