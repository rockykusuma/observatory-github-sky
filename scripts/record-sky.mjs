// Records GitHub's trending charts into a folder of small JSON files:
//
//   index.json             { v, updatedAt, days: ["2026-12-26", …] }  oldest first
//   days/2026-12-26.json   { v, date, recordedAt, daily, weekly, monthly }
//
// Usage: node scripts/record-sky.mjs <output folder>
// Run on a schedule by .github/workflows/record-sky.yml.

import { mkdir, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { parseTrending } from "./trending.mjs";

const PERIODS = ["daily", "weekly", "monthly"];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchChart(since, { fetch, retryMs }) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(`https://github.com/trending?since=${since}`, {
        headers: { "User-Agent": "observatory-sky-recorder" },
        signal: AbortSignal.timeout(20_000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const repos = parseTrending(await res.text());
      // An empty or half-read chart means GitHub changed its page. Fail loudly
      // rather than write a hole into the archive.
      if (!repos.length || repos.every((r) => !r.stars)) throw new Error("could not read the page");
      return repos;
    } catch (e) {
      if (attempt === 3) throw new Error(`${since} trending: ${e.message}`);
      await sleep(retryMs * attempt);
    }
  }
}

// Birth dates give each repo a lifetime stars-per-day baseline later on. They
// are a bonus: a failed lookup leaves createdAt null and the night is still kept.
async function fetchCreatedAt(fullName, { fetch, token }) {
  try {
    const res = await fetch(`https://api.github.com/repos/${fullName}`, {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "observatory-sky-recorder",
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      signal: AbortSignal.timeout(20_000),
    });
    return res.ok ? (await res.json()).created_at ?? null : null;
  } catch {
    return null;
  }
}

export async function recordSky(dir, { fetch = globalThis.fetch, now = new Date(), token, retryMs = 5000 } = {}) {
  const charts = {};
  for (const p of PERIODS) charts[p] = await fetchChart(p, { fetch, retryMs });

  for (const repo of charts.daily) {
    repo.createdAt = await fetchCreatedAt(repo.fullName, { fetch, token });
  }

  const date = now.toISOString().slice(0, 10);
  const recordedAt = now.toISOString();
  const days = join(dir, "days");
  const save = (path, data) => writeFile(path, JSON.stringify(data) + "\n");

  await mkdir(days, { recursive: true });
  await save(join(days, `${date}.json`), { v: 1, date, recordedAt, ...charts });

  const recorded = (await readdir(days))
    .map((f) => f.match(/^(\d{4}-\d\d-\d\d)\.json$/)?.[1])
    .filter(Boolean)
    .sort();
  await save(join(dir, "index.json"), { v: 1, updatedAt: recordedAt, days: recorded });

  // The archive lives on its own branch; tell Vercel not to build it.
  await save(join(dir, "vercel.json"), { git: { deploymentEnabled: false } });

  return { date, repos: charts.daily.length, nights: recorded.length };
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
