// The Observatory's own memory: trending charts recorded several times a day by
// .github/workflows/record-sky.yml and committed to the `sky-data` branch.
// GitHub serves the files as static JSON, so reading them costs no API quota.

import { nightFile } from "./catalog.js";

const BASE =
  import.meta.env.VITE_SKY_DATA_URL ||
  "https://raw.githubusercontent.com/rockykusuma/observatory-github-sky/sky-data";

// A slow archive must not hold up the page: give up and ask GitHub instead.
const TIMEOUT_MS = 5000;

const inFlight = new Map();

function load(path) {
  if (!inFlight.has(path)) {
    const request = fetch(`${BASE}/${path}`, { signal: AbortSignal.timeout(TIMEOUT_MS) }).then((res) => {
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`archive ${res.status}`);
      return res.json();
    });
    request.catch(() => inFlight.delete(path)); // let a failed read be retried
    inFlight.set(path, request);
  }
  return inFlight.get(path);
}

/** Every recorded night as YYYY-MM-DD, oldest first. Empty before the first recording. */
export async function fetchNights() {
  return (await load("index.json"))?.days ?? [];
}

/** One night's trending chart, in rank order. */
export async function fetchNight(date) {
  const night = await load(`days/${date}.json`);
  if (!night) throw new Error("not-recorded");
  return night.daily.map(withLinks);
}

/** Recorded charts store only what GitHub's page says; fill in what follows from the name. */
export function withLinks(r) {
  const [owner, name] = r.fullName.split("/");
  return {
    ...r,
    id: r.fullName,
    owner,
    name,
    url: `https://github.com/${r.fullName}`,
    avatar: `https://avatars.githubusercontent.com/${owner}?size=128`,
  };
}

/** Weeks with a sky report, by the Sunday they end on, oldest first. */
export async function fetchReportWeeks() {
  return (await load("reports/index.json"))?.weeks ?? [];
}

export async function fetchReport(week) {
  const report = await load(`reports/${week}.json`);
  if (!report) throw new Error("no-report");
  return report;
}

/** The latest saved answers for the main sections, or null if they can't be read. */
export async function fetchSnapshot() {
  const snapshot = await load("snapshot.json").catch(() => null);
  return snapshot?.v === 1 ? snapshot : null;
}

/** Saved look-backs for a date, or null. They're redone each year, when there is a new past year. */
export async function fetchLookBack(year, month, day) {
  const saved = await load(nightFile(month, day)).catch(() => null);
  return saved?.v === 1 && saved.year === year ? saved : null;
}

/**
 * How each repo moved since the previous recorded night.
 * @returns {(number|"new"|null)[]} places climbed (negative = fell), "new" if it
 *   wasn't on the previous chart, null when there is no previous night
 */
export function rankChanges(repos, previous) {
  if (!previous) return repos.map(() => null);
  const before = new Map(previous.map((r, i) => [r.fullName, i]));
  return repos.map((r, i) => (before.has(r.fullName) ? before.get(r.fullName) - i : "new"));
}
