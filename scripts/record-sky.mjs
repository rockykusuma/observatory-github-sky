// Records GitHub's sky into a folder of small JSON files:
//
//   index.json             { v, updatedAt, days: ["2026-12-26", …] }  oldest first
//   days/2026-12-26.json   { v, date, recordedAt, daily, weekly, monthly }
//   snapshot.json          the latest answers for the site's main sections
//   feed.xml               RSS: new supernovae and weekly reports
//   reports/2026-12-27.json  a finished week, by the Sunday it ends on; index.json lists them
//   nights/12-26.json      { v, year, brightest, almanac } looking back from that date
//
// Usage: node scripts/record-sky.mjs <output folder>
// Run on a schedule by .github/workflows/record-sky.yml.

import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import {
  AI_FETCH, AI_MODES, aiQuery, almanacDate, almanacYears, bornQuery, daysAgo, DEEP_FIELD_FETCH,
  deepFieldQuery, looksLegit, NEWBORN_WINDOWS, nightFile, nightWindow, pastYears, repoUrl, RIVALRIES,
  searchUrl, SPECTRO_PRESETS, starCurve, starHistoryUrls, toRepo,
} from "../src/catalog.js";
import { weekEnding, weeklyReport } from "../src/report.js";
import { newSupernovae } from "../src/supernova.js";
import { buildFeed } from "./feed.mjs";
import { parseTrending } from "./trending.mjs";

const PERIODS = ["daily", "weekly", "monthly"];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const ATTEMPTS = 3;

/** Try a few times, waiting longer each time. */
async function retry(what, retryMs, fn) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fn(attempt);
    } catch (e) {
      if (attempt === ATTEMPTS) throw new Error(`${what}: ${e.message}`);
      await sleep(retryMs * attempt);
    }
  }
}

function telescope({ fetch, token, retryMs, searchGapMs }) {
  const get = async (url, headers) => {
    const res = await fetch(url, {
      headers: { "User-Agent": "observatory-sky-recorder", ...headers },
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res;
  };
  const api = async (url, accept = "application/vnd.github+json") =>
    (await get(url, { Accept: accept, ...(token && { Authorization: `Bearer ${token}` }) })).json();

  return {
    chart: (since) =>
      retry(`${since} trending`, retryMs, async () => {
        const repos = parseTrending(await (await get(`https://github.com/trending?since=${since}`)).text());
        // An empty or half-read chart means GitHub changed its page. Fail loudly
        // rather than write a hole into the archive.
        if (!repos.length || repos.every((r) => !r.stars)) throw new Error("could not read the page");
        return repos;
      }),

    // GitHub allows 30 searches a minute with a token, so they are spaced out.
    // The long retry waits out a limit that something else used up.
    search: (q, perPage) =>
      retry(`search "${q}"`, retryMs * 6, async (attempt) => {
        await sleep(searchGapMs);
        const json = await api(searchUrl(q, { perPage }));
        // Slow queries can come back partial. Ask again, but settle for it in
        // the end: it's no worse than what the page would have shown.
        if (json.incomplete_results && attempt < ATTEMPTS) throw new Error("partial results");
        return json.items.map(toRepo);
      }),

    // Single repos are extras: a failed lookup is null, and the site asks for itself.
    repo: (fullName) => api(repoUrl(fullName)).then(toRepo).catch(() => null),

    starHistory: (repo) =>
      Promise.all(starHistoryUrls(repo).map((url) => api(url)))
        .then(starCurve)
        .catch((e) => {
          console.warn(`star history of ${repo.fullName}: ${e.message}`);
          return null;
        }),
  };
}

const FEED_NIGHTS = 30;
const FEED_REPORTS = 8;

const load = async (path) => JSON.parse(await readFile(path, "utf8"));
const save = (path, data) => writeFile(path, JSON.stringify(data) + "\n");

/** Today's charts go in the permanent archive. */
async function recordDay(dir, scope, now) {
  const charts = {};
  for (const p of PERIODS) charts[p] = await scope.chart(p);

  // Birth dates give each repo a lifetime stars-per-day baseline later on.
  const repos = {};
  for (const r of charts.daily) {
    const repo = await scope.repo(r.fullName);
    r.createdAt = repo?.createdAt ?? null;
    if (repo) repos[r.fullName.toLowerCase()] = repo;
  }

  const date = now.toISOString().slice(0, 10);
  const recordedAt = now.toISOString();
  const days = join(dir, "days");
  await mkdir(days, { recursive: true });
  await save(join(days, `${date}.json`), { v: 1, date, recordedAt, ...charts });

  const recorded = (await readdir(days))
    .map((f) => f.match(/^(\d{4}-\d\d-\d\d)\.json$/)?.[1])
    .filter(Boolean)
    .sort();
  await save(join(dir, "index.json"), { v: 1, updatedAt: recordedAt, days: recorded });

  // The archive lives on its own branch; tell Vercel not to build it.
  await save(join(dir, "vercel.json"), { git: { deploymentEnabled: false } });

  return { date, charts, repos, recorded };
}

/**
 * The feed and weekly reports use finished days only: until a day is over, its
 * numbers and the order of its supernovae can still change.
 */
async function publishReports(dir, now, { date: today, recorded }) {
  // Older nights than the feed shows, to tell a new supernova from an old one.
  const finished = recorded.filter((d) => d < today).slice(-2 * FEED_NIGHTS);
  const nights = await Promise.all(finished.map((d) => load(join(dir, "days", `${d}.json`))));
  const supernovae = newSupernovae(nights);

  const reports = join(dir, "reports");
  await mkdir(reports, { recursive: true });
  const listed = async () =>
    (await readdir(reports)).map((f) => f.match(/^(\d{4}-\d\d-\d\d)\.json$/)?.[1]).filter(Boolean).sort();

  const published = new Set(await listed());
  const latest = finished.length && [...new Set(finished.map(weekEnding))].filter((w) => w < today).at(-1);
  if (latest && !published.has(latest)) {
    const inWeek = (x) => weekEnding(x.date) === latest;
    await save(join(reports, `${latest}.json`), {
      ...weeklyReport(latest, nights.filter(inWeek), supernovae.filter(inWeek)),
      publishedAt: now.toISOString(),
    });
  }
  const weeks = await listed();
  await save(join(reports, "index.json"), { v: 1, weeks });

  const shown = new Set(finished.slice(-FEED_NIGHTS));
  await writeFile(
    join(dir, "feed.xml"),
    buildFeed(
      supernovae.filter((s) => shown.has(s.date)),
      await Promise.all(weeks.slice(-FEED_REPORTS).map((w) => load(join(reports, `${w}.json`)))),
      now
    )
  );
}

/** Everything the front page would otherwise ask GitHub for on each visit. */
async function recordSnapshot(dir, scope, now, { charts, repos }) {
  const newborn = {};
  for (const { days } of NEWBORN_WINDOWS) {
    newborn[days] = await scope.search(bornQuery({ from: daysAgo(days) }), 10);
  }
  const ai = {};
  for (const m of AI_MODES) {
    ai[m.id] = (await scope.search(aiQuery(m), AI_FETCH)).filter(looksLegit).slice(0, 12);
  }
  const deepField = await scope.search(deepFieldQuery("all"), DEEP_FIELD_FETCH);

  const known = { ...repos };
  for (const name of [...RIVALRIES.flatMap((r) => [r.a, r.b]), ...SPECTRO_PRESETS]) {
    const key = name.toLowerCase();
    if (known[key]) continue;
    const repo = await scope.repo(name);
    if (repo) known[key] = repo;
  }

  const starHistory = {};
  for (const name of SPECTRO_PRESETS) {
    const key = name.toLowerCase();
    const points = known[key] && (await scope.starHistory(known[key]));
    if (points) starHistory[key] = points;
  }

  await save(join(dir, "snapshot.json"), {
    v: 1, updatedAt: now.toISOString(), trending: charts, newborn, ai, deepField, repos: known, starHistory,
  });
}

/**
 * Look-backs barely change, so each date is done once a year. Yesterday and
 * tomorrow are included because it's already or still that date somewhere.
 */
async function recordLookBacks(dir, scope, now) {
  await mkdir(join(dir, "nights"), { recursive: true });
  for (const offset of [0, 1, -1]) {
    const d = new Date(now.getTime() + offset * 864e5);
    const [year, month, day] = [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()];
    const path = join(dir, nightFile(month, day));
    const existing = await readFile(path, "utf8").then(JSON.parse).catch(() => null);
    if (existing?.year === year) continue;

    const brightest = {};
    for (const y of pastYears(year)) {
      brightest[y] = (await scope.search(bornQuery(nightWindow(y, month, day)), 1))[0] ?? null;
    }
    const almanac = {};
    for (const y of almanacYears(year, month, day)) {
      const date = almanacDate(y, month, day);
      almanac[y] = (await scope.search(bornQuery({ from: date, to: date }), 1))[0] ?? null;
    }
    await save(path, { v: 1, year, brightest, almanac });
  }
}

export async function recordSky(
  dir,
  { fetch = globalThis.fetch, now = new Date(), token, retryMs = 5000, searchGapMs = 2200 } = {}
) {
  const scope = telescope({ fetch, token, retryMs, searchGapMs });
  // The day comes first: it can't be recorded later, everything else can.
  const day = await recordDay(dir, scope, now);
  await publishReports(dir, now, day);
  await recordSnapshot(dir, scope, now, day);
  await recordLookBacks(dir, scope, now);
  return { date: day.date, repos: day.charts.daily.length, nights: day.recorded.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = process.argv[2];
  if (!dir) {
    console.error("usage: node scripts/record-sky.mjs <output folder>");
    process.exit(1);
  }
  const r = await recordSky(dir, { token: process.env.GITHUB_TOKEN });
  console.log(`Recorded ${r.repos} repos for ${r.date}. ${r.nights} night(s) in the archive.`);
}
