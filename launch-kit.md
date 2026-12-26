# 🔭 The Observatory — Launch Kit

Last checked against the site on 2026-12-26. Everything except the Hacker News section is ready to copy-paste. Follow the schedule at the bottom: one big channel per day, never two launches on the same day (you can't tend two comment sections at once, and early engagement is what decides all of them).

**Say it accurately.** These are the claims readers will test:

| Don't say | Say | Why |
|---|---|---|
| "no backend", "runs entirely in your browser" | "no database; one small function draws the share images" | `api/sky.js` draws constellation cards and badges |
| "no tracking" | "no signup, no cookies" | Vercel Analytics counts visits anonymously |
| "trending archive back to 2008" | "the brightest repos born in any month since 2008" | The Telescope ranks repos by when they were created and their stars today. Sky Replay is the trending archive, and it starts on 2026-12-26 |
| "GitHub has no star-history API" | "built from GitHub's weekly star history" | GitHub closed the stargazer lists in 2026 and added a history endpoint |
| "10×+ gets a designation" | "3×+ gets a designation, 10×+ is a nova or brighter" | That is how `src/supernova.js` classes them |

---

## 1. Hacker News — Show HN (highest priority)

**Where:** news.ycombinator.com/submit
**When:** Tuesday–Thursday, 8:00–10:00am ET. Do NOT post on a Friday or weekend.
**URL to submit:** `https://gitobservatory.com` (no www, no UTM — HN strips/penalizes tracking params)

**Title (pick one — 80 char limit):**

> Show HN: GitHub charted as a night sky, with supernova detection

Alternates if you want to test the framing:

> Show HN: I turned GitHub trending into a planetarium. It costs $0 to run
> Show HN: Every GitHub star is a real star – a night sky of tonight's rising repos

**Write the text yourself.** Hacker News doesn't allow generated or AI-edited text in posts or comments ([guidelines](https://news.ycombinator.com/newsguidelines.html)), so there is no draft here on purpose. Put your text in the submission's text field, or post it as the first comment. Facts to draw on, in your own words:

- Why you built it, and what surprised you. This is the part only you can write.
- Cost: $0 to run. No database, no AI APIs. A scheduled GitHub Action reads trending four times a day and commits JSON to a git branch; the page loads its opening views from that.
- The one piece of server code draws link previews and README badges, because those are read by machines that don't run JavaScript.
- Supernova Watch: tonight's star gain ÷ lifetime stars per day. Δ-magnitude is 2.5·log₁₀ of that ratio. Classes: Flare 3×, Nova 10×, Type II 30×, Type Ia 100×.
- Search is a rule-based parser: "rust cli tools >1k stars this year" becomes a GitHub query, and chips show how it was read.
- Star history: GitHub closed public stargazer lists in 2026, which broke the old sampling trick. The curve now adds up GitHub's weekly counts, 30 weeks per request.
- Things to try: `?sky=2013-05` (the month React was born), `/sky/<username>`, `?notes=open`.
- Known limits, better said first: visitors without a token get 60 GitHub requests an hour, and an old repo's star curve can use 24 of them. Sky Replay only goes back to 2026-12-26.

**Check that your account can post.** HN is [temporarily restricting Show HNs](https://news.ycombinator.com/showlim) from people new to the site. If yours is new, take part for a while first.

**HN survival rules:**

- Reply to every comment in the first 3 hours. Substantive, technical, zero marketing-speak.
- Someone WILL ask "why not just use GitHub trending?" — answer: trending shows one day with no history, no archive, no per-repo baselines; the Observatory records the chart every day, compares each repo with its own lifetime average, and shows the brightest repos born in any month since 2008. (Points to make, in your own words.)
- Someone WILL find a bug. Thank them, fix it live if you can, reply "fixed — thanks!" Nothing plays better on HN.
- Do not ask friends to upvote (HN detects voting rings and kills the post).
- If it doesn't take off, you may repost once after ~2 weeks with a different title. HN allows this for Show HN.

---

## 2. Reddit

**Rules of engagement:** one subreddit per day. Read each sub's self-promotion policy the morning you post. Reply to every comment. Never post the same title twice.

### r/InternetIsBeautiful — biggest traffic potential

**Title:**
> A site that charts GitHub as a night sky — tonight's fastest-rising repos become the brightest stars, and repos that suddenly explode get real supernova designations

**Body:** none (link post). Add a top comment:

> Creator here — a few things to try: type any GitHub username into "Your Sky" to see your repos drawn as a constellation, or point the telescope at the month you started programming. The planetarium mode (top right) flies you through tonight's top five. You can share your constellation as a link, or put it on your GitHub profile. It's free, with no signup and no cookies.

### r/webdev — technical build story

**When:** Saturday only, with the Showoff Saturday flair. Project posts on other days are removed, and so are posts that read as AI-written, so put this in your own words first.

**Title:**
> I built a GitHub "night sky" that costs $0 to run — the database is a git branch. Here's how

**Body:**

> The Observatory (gitobservatory.com) charts GitHub as a night sky: tonight's fastest-rising repos are the brightest stars, repos that suddenly spike above their lifetime daily average get supernova designations with real Δ-magnitudes, and you can see the brightest repos born in any month since 2008.
>
> The interesting constraint: I wanted it to cost literally $0 forever. That forced some fun engineering —
>
> - The database is a git branch. A GitHub Action reads trending four times a day and commits small JSON files; the page loads its opening views from those, so most visitors barely touch GitHub's rate limits (10 searches/min, 60 other requests/hr). Anything you search for goes from your browser straight to GitHub.
> - One small serverless function draws the shareable constellation images, and the CDN keeps each for a day.
> - The natural-language search ("rust cli tools >1k stars this year") is a hand-written rule-based parser that compiles English to GitHub search syntax. No LLM.
> - I used to rebuild star curves by sampling stargazer timestamps, until GitHub closed those lists this year. Now I add up its weekly star counts, back to each repo's first week.
> - GitHub's trending page has no API and blocks CORS, so it's proxied through a Vercel rewrite (zero compute).
> - Stack: React 19 + Vite + Framer Motion.
>
> Every trick is documented in a Field Notes overlay on the site: gitobservatory.com?notes=open
>
> Happy to answer questions about any of it.

### r/SideProject

**Title:**
> My side project: GitHub as a night sky. Supernova detection, a telescope back to 2008, and your account drawn as a constellation you can share — $0/month to run

**Body:** short version of the r/webdev body + one line on the origin ("started as an experiment, turned into a full astronomical instrument").

### r/github

**Title:**
> I made a night-sky view of GitHub — trending as constellations, star-spike "supernovae," and a constellation badge for your profile README

**Body:** link + the top comment from r/InternetIsBeautiful, plus the badge:

> Add your constellation to your profile README: `[![My sky](https://www.gitobservatory.com/sky/USERNAME/badge.svg)](https://www.gitobservatory.com/sky/USERNAME)`

---

## 3. Product Hunt

**When:** launch at 12:01am PT, Tuesday–Thursday. Clear your calendar that day — you need to answer comments for ~12 hours.

**Name:** The Observatory
**Tagline (60 chars):** `GitHub charted as a night sky. Every star is a real star.`
**Description (500 characters at most):**

> See GitHub as a night sky. Tonight's fastest-rising repos are the brightest stars, and repos that suddenly explode get supernova designations (SN 2026-12-26B) with real Δ-magnitudes. See the brightest repos born in any month since 2008, chart any repo's star history, and turn your GitHub account into a constellation you can share or add to your README. Follow new supernovae by RSS. Free, no signup, no cookies.

**Topics:** Developer Tools, GitHub, Open Source, Data Visualization
**Gallery (in this order, all in `launch-assets/`, 1270 × 760 or double):**

1. `planetarium.gif`: the Night Tour
2. `your-sky.png`: a constellation (Deno's, as the example)
3. `supernova-watch.png`: **retake just before launch.** It shows the night of Dec 26, whose top repo is a collection of meme videos with some crude titles
4. `spectrograph.png`: React's star history
5. `telescope.png`: May 2013, the month React was born
6. `public/og-image.png`: the title card (1200 × 630)

`planetarium-tour.mp4` is the full tour, for X or a video slot. The logo is `ph-thumbnail-240.png`. Every image is the real site with real data.

**Maker's first comment:**

> Hey Product Hunt! 👋 The Observatory started as an experiment — "what if GitHub trending looked like the night sky?" — and turned into a full astronomical instrument.
>
> My favorite part is what it doesn't have: no database, no AI APIs, no cookies, no signup. It costs $0 to run: a scheduled job saves the sky to a git branch, and your browser does the rest. Even the natural-language search is a hand-written parser.
>
> Things to try first:
> ⭐ Type your GitHub username into "Your Sky" — your repos, drawn as a constellation you can share
> 💥 Check Supernova Watch — repos gaining stars many times faster than their lifetime average
> 🔭 Point the Telescope at the month you started coding, and see which famous repos were born then
>
> For the engineers asking "wait, how?" — Field Notes documents every trick: gitobservatory.com?notes=open
>
> I'd love to hear what constellation you find!

---

## 4. Newsletter submissions

Send these the same week as the HN launch (a front-page HN run makes editors say yes). Short pitches — editors skim.

### TLDR Web Dev — tldr.tech (submission form on site)

> **The Observatory — GitHub charted as a night sky (gitobservatory.com)**
> Tonight's fastest-rising repos become the brightest stars. Repos spiking far above their lifetime average get supernova designations with Δ-magnitudes. Includes the brightest repos born in any month since 2008, star-history curves for any repo, a weekly sky report with RSS, and your GitHub account drawn as a shareable constellation. $0 to run, no signup.

### JavaScript Weekly / Frontend Focus — cooperpress.com/publications (submit via their form)

> Subject: The Observatory — GitHub as a night sky, built with React 19 + Vite, $0 to run
>
> Hi — I built The Observatory (gitobservatory.com), a React 19 + Vite app that charts GitHub as a night sky: trending repos as stars, sudden star spikes as supernovae with real astronomical math, and your own account as a constellation you can share. There's no database: a GitHub Action commits the trending chart to a git branch four times a day, and the page reads it from there. The rest is working within GitHub's free rate limits and a hand-written English→search-query parser. It's all documented in a Field Notes overlay: gitobservatory.com?notes=open. Thought it might suit an issue.

### Bytes (bytes.dev) — reply to any issue or use the contact form; same pitch as JS Weekly, more casual tone.

### Console.dev — console.dev/submit

> The Observatory — a free, open source (MIT) site that charts GitHub as a night sky. Supernova detection for anomalous star spikes, a daily trending archive you can replay, star history for any repo, natural-language repo search via a rule-based parser, and an RSS feed. $0 infra, no signup, no cookies.

---

## 5. X/Twitter thread

Post 9–11am ET. First tweet is everything — no links in tweet 1 (put the link in tweet 2 or last; X deprioritizes link tweets).

> **1/** Every GitHub star is a real star. 🔭
>
> I built a site that charts GitHub as a night sky — tonight's fastest-rising repos become the brightest stars.
>
> [planetarium-tour.mp4]
>
> And when a repo suddenly explodes? It gets a real supernova designation. A thread:

> **2/** This is Supernova Watch.
>
> When a repo gains 10×+ its lifetime daily average, that's not a good day — that's a detonation.
>
> It gets a designation (SN 2026-12-26B) and a Δ-magnitude: 2.5·log₁₀ of the flux ratio. The way astronomers actually calculate it.
>
> [supernova-watch.png, retaken that day]

> **3/** The Telescope: point it at any month back to 2008 and see the biggest repos born then.
>
> May 2013 gave us React, Ghost and pm2.
>
> [telescope.png]

> **4/** The Spectrograph: type any repo, get its full star-history curve and a stellar classification — Protostar → Hypergiant.
>
> It adds up GitHub's own weekly star counts, all the way back to the repo's first week.
>
> [spectrograph.png]

> **5/** Your Sky: your own GitHub account, drawn as a constellation.
>
> Every one has its own link: gitobservatory.com/sky/yourname. What does yours look like? 👇
>
> [your-sky.png, or your own card from /sky/rockykusuma/card.png]

> **6/** The part engineers don't believe: it costs $0 to run.
>
> No AI APIs. No cookies. The database is a git branch that a scheduled job commits to.
>
> Even the natural-language search — "rust cli tools >1k stars this year" — is a hand-written parser.

> **7/** Every trick is documented in the Field Notes: star history, the English→query compiler, the supernova math, cache-as-weather.
>
> 🔭 gitobservatory.com
> ✎ gitobservatory.com?notes=open
>
> Go find your constellation.

---

## 6. Launch schedule

Starts after the holidays, so there are people around to see it. By then Sky Replay has more than a week of nights and the first weekly reports are out.

| Date | Action |
|---|---|
| **Mon, Jan 4** | Retake `supernova-watch.png` and check every link here. Check that the feed and weekly report have entries. LinkedIn post, if you still want one (its text isn't in this file). |
| **Tue, Jan 5** | **Show HN**, 8–10am ET. Keep the day free for comments. |
| **Wed, Jan 6** | X/Twitter thread. Submit the newsletter pitches. |
| **Thu, Jan 7** | r/InternetIsBeautiful. |
| **Sat, Jan 9** | r/webdev (Showoff Saturday). |
| **Mon, Jan 11** | r/SideProject. |
| **Tue, Jan 12** | r/github. |
| **Thu, Jan 14** | **Product Hunt**, 12:01am PT. |
| **After** | Submit to awesome-lists. Write up how it went on dev.to or Hashnode. |

**Universal rules:** never launch two channels the same day · reply to every comment within the first 3 hours · each channel gets its own framing (HN = engineering, Reddit r/IIB = wonder, PH = product, X = story) · the ?notes=open Field Notes link is your credibility weapon everywhere engineers gather.
