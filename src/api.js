// GitHub search API client with localStorage caching.
// Unauthenticated limit: 10 search requests/minute — caching matters.

import {
  AI_FETCH, AI_MODES, aiQuery, bornQuery, daysAgo, DEEP_FIELD_FETCH, deepFieldQuery,
  looksLegit, repoUrl, searchUrl, STAR_MEDIA_TYPE, starSamples, toRepo,
} from "./catalog.js";
import { fetchSnapshot, withLinks } from "./archive.js";

// ---------- optional personal access token (BYO, localStorage only) ----------
// Unauthenticated: 10 search req/min, 60 core req/hr. With any PAT (no scopes
// needed): 30 search req/min, 5000 core req/hr. The token never leaves the
// visitor's browser.
const TOKEN_KEY = "observatory:token";

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

export function setToken(t) {
  try {
    if (t) localStorage.setItem(TOKEN_KEY, t.trim());
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* fine */
  }
}

export function ghHeaders(accept = "application/vnd.github+json") {
  const h = { Accept: accept };
  const t = getToken();
  if (t) h.Authorization = `Bearer ${t}`;
  return h;
}

function cacheKey(query) {
  return `observatory:${query}`;
}

function readCache(query, ttlMs) {
  try {
    const raw = localStorage.getItem(cacheKey(query));
    if (!raw) return null;
    const { at, data } = JSON.parse(raw);
    if (ttlMs !== Infinity && Date.now() - at > ttlMs) return null;
    return data;
  } catch {
    return null;
  }
}

function writeCache(query, data) {
  try {
    localStorage.setItem(cacheKey(query), JSON.stringify({ at: Date.now(), data }));
  } catch {
    /* storage full — fine */
  }
}

// ---------- saved data first ----------
// The recorder (scripts/record-sky.mjs) saves the answers every visitor needs,
// so most of the page loads without spending anyone's rate limit. The recorder
// runs every few hours; anything older than this means it has missed runs.
const SNAPSHOT_FRESH_MS = 12 * 60 * 60 * 1000;

/** Saved answer while it's fresh, else ask GitHub, else the saved one after all. */
async function savedOr(pick, live) {
  const snapshot = await fetchSnapshot();
  const saved = snapshot && pick(snapshot);
  if (saved && Date.now() - new Date(snapshot.updatedAt) < SNAPSHOT_FRESH_MS) return saved;
  try {
    return await live();
  } catch (e) {
    if (saved) return saved;
    throw e;
  }
}

/** GET a GitHub API URL through the cache; a rate limit falls back to a stale copy. */
async function cachedGet(url, ttlMs, transform) {
  const cached = readCache(url, ttlMs);
  if (cached) return cached;

  const res = await fetch(url, { headers: ghHeaders() });
  if (res.status === 403 || res.status === 429) {
    const stale = readCache(url, Infinity);
    if (stale) return stale;
    throw new Error("rate-limit");
  }
  if (res.status === 404) throw new Error("not-found");
  if (res.status === 422) throw new Error("bad-query");
  if (!res.ok) throw new Error(`GitHub API ${res.status}`);

  const data = transform(await res.json());
  writeCache(url, data);
  return data;
}

const toRepos = (json) => (json.items || []).map(toRepo);

/** Generic repo search from a prebuilt qualifier string (see nlq.js). */
export function searchRepos({ q, sort = "stars", perPage = 12, ttlMs = 10 * 60 * 1000 }) {
  return cachedGet(searchUrl(q, { sort, perPage }), ttlMs, toRepos);
}

/**
 * Search repos created in a window, ranked by stars.
 * @param {object} opts
 * @param {string} opts.from   YYYY-MM-DD
 * @param {string} [opts.to]   YYYY-MM-DD
 * @param {string} [opts.language]
 * @param {string} [opts.topic]
 * @param {number} [opts.perPage]
 * @param {number} [opts.ttlMs]  cache lifetime (Infinity for immutable past windows)
 */
export function searchTopRepos({ perPage = 10, ttlMs = 30 * 60 * 1000, ...born }) {
  return searchRepos({ q: bornQuery(born), perPage, ttlMs });
}

/** The brightest repos born in the last `days` days (one of NEWBORN_WINDOWS). */
export function fetchNewborn({ days, language = "all" }) {
  return savedOr(
    (snapshot) => language === "all" && snapshot.newborn[days],
    () => searchTopRepos({ from: daysAgo(days), language })
  );
}

/**
 * Search the AI corner of GitHub, ranked by stars.
 * @param {object} opts
 * @param {"alltime"|"year"|"fresh"} [opts.mode]
 * @param {number} [opts.perPage]
 */
export async function searchAIRepos({ mode = "alltime", perPage = 12 } = {}) {
  const m = AI_MODES.find((x) => x.id === mode) || AI_MODES[0];
  const repos = await savedOr(
    (snapshot) => snapshot.ai[m.id],
    () => searchRepos({ q: aiQuery(m), perPage: AI_FETCH, ttlMs: 30 * 60 * 1000 })
  );
  return repos.filter(looksLegit).slice(0, perPage);
}

/**
 * GitHub's OFFICIAL trending — repos ranked by stars gained today/this week/
 * this month, regardless of repo age. No public API exists, so we fetch the
 * trending page through a proxy (/gh-trending) and parse it — unless the
 * recorder already has, which also spares the visitor a half-megabyte page.
 * @param {"daily"|"weekly"|"monthly"} since
 * @param {string} [language]
 */
export function fetchOfficialTrending(since = "daily", language = "all") {
  return savedOr(
    (snapshot) => language === "all" && snapshot.trending[since].map(withLinks),
    () => fetchTrendingPage(since, language)
  );
}

async function fetchTrendingPage(since, language) {
  const langPath =
    language && language !== "all" ? `/${encodeURIComponent(language.toLowerCase())}` : "";
  const url = `/gh-trending${langPath}?since=${since}`;

  const cached = readCache(url, 30 * 60 * 1000);
  if (cached) return cached;

  const res = await fetch(url);
  if (!res.ok) throw new Error(`trending page ${res.status}`);
  const html = await res.text();

  const doc = new DOMParser().parseFromString(html, "text/html");
  const rows = [...doc.querySelectorAll("article.Box-row")];
  const num = (s) => parseInt(String(s).replace(/[^\d]/g, ""), 10) || 0;

  const items = rows.map((row, i) => {
    const fullName = (row.querySelector("h2 a")?.getAttribute("href") ?? "").replace(/^\//, "");
    const [owner = "", name = ""] = fullName.split("/");
    const gainedEl = [...row.querySelectorAll("span")].find((s) =>
      /stars (today|this week|this month)/.test(s.textContent)
    );
    return {
      id: fullName,
      rank: i + 1,
      owner,
      name,
      fullName,
      url: `https://github.com/${fullName}`,
      avatar: `https://avatars.githubusercontent.com/${owner}?size=128`,
      description: row.querySelector("p")?.textContent.trim() || null,
      language:
        row.querySelector('[itemprop="programmingLanguage"]')?.textContent.trim() || null,
      stars: num(row.querySelector('a[href$="/stargazers"]')?.textContent),
      forks: num(row.querySelector('a[href$="/forks"]')?.textContent),
      gained: gainedEl ? num(gainedEl.textContent) : null,
    };
  });

  if (items.length === 0) throw new Error("trending parse failed");
  writeCache(url, items);
  return items;
}

/** Fetch a single repo's data (for Eclipse Watch, the Spectrograph, and Supernova Watch). */
export function fetchRepo(fullName) {
  return savedOr(
    (snapshot) => snapshot.repos[fullName.toLowerCase()],
    () => cachedGet(repoUrl(fullName), 60 * 60 * 1000, toRepo)
  );
}

// ---------- Spectrograph: sampled star history ----------
/** A few { t, s } points on a repo's cumulative star curve (see starSamples). */
export function fetchStarHistory(fullName, totalStars) {
  return savedOr(
    (snapshot) => snapshot.starHistory[fullName.toLowerCase()],
    () => sampleStarHistory(fullName, totalStars)
  );
}

async function sampleStarHistory(fullName, totalStars) {
  const key = `starhist:${fullName}:${Math.floor(totalStars / 500)}`;
  const cached = readCache(key, 24 * 60 * 60 * 1000);
  if (cached) return cached;

  const results = await Promise.all(
    starSamples(fullName, totalStars).map(async ({ url, s }) => {
      const res = await fetch(url, { headers: ghHeaders(STAR_MEDIA_TYPE) });
      if (res.status === 403 || res.status === 429) throw new Error("rate-limit");
      if (!res.ok) return null;
      const t = (await res.json())?.[0]?.starred_at;
      return t ? { t, s } : null;
    })
  );

  const points = results.filter(Boolean).sort((a, b) => new Date(a.t) - new Date(b.t));
  writeCache(key, points);
  return points;
}

// ---------- Deep Field ----------
// One search over young, modestly-starred repos; the gem scoring happens
// client-side (fork/star depth + push freshness), so this costs a single
// request per language.
export function searchDeepField({ language = "all" } = {}) {
  return savedOr(
    (snapshot) => language === "all" && snapshot.deepField,
    () => searchRepos({ q: deepFieldQuery(language), perPage: DEEP_FIELD_FETCH, ttlMs: 30 * 60 * 1000 })
  );
}

// ---------- Your Sky ----------
/** Fetch a GitHub user's public profile (for the personal constellation). */
export async function fetchUser(username) {
  const url = `https://api.github.com/users/${encodeURIComponent(username)}`;
  const cached = readCache(url, 60 * 60 * 1000);
  if (cached) return cached;

  const res = await fetch(url, { headers: ghHeaders() });
  if (res.status === 403 || res.status === 429) {
    const stale = readCache(url, Infinity);
    if (stale) return stale;
    throw new Error("rate-limit");
  }
  if (res.status === 404) throw new Error("not-found");
  if (!res.ok) throw new Error(`user ${res.status}`);

  const u = await res.json();
  const data = {
    login: u.login,
    name: u.name,
    avatar: u.avatar_url,
    url: u.html_url,
    bio: u.bio,
    followers: u.followers,
    publicRepos: u.public_repos,
    createdAt: u.created_at,
  };
  writeCache(url, data);
  return data;
}

export function monthWindow(year, month) {
  const from = `${year}-${String(month).padStart(2, "0")}-01`;
  const last = new Date(year, month, 0).getDate();
  const to = `${year}-${String(month).padStart(2, "0")}-${String(last).padStart(2, "0")}`;
  return { from, to };
}

export const LANGUAGE_COLORS = {
  JavaScript: "#f1e05a",
  TypeScript: "#3178c6",
  Python: "#3572A5",
  Rust: "#dea584",
  Go: "#00ADD8",
  Java: "#b07219",
  C: "#555555",
  "C++": "#f34b7d",
  "C#": "#178600",
  Ruby: "#701516",
  Swift: "#F05138",
  Kotlin: "#A97BFF",
  PHP: "#4F5D95",
  Shell: "#89e051",
  HTML: "#e34c26",
  CSS: "#563d7c",
  "Jupyter Notebook": "#DA5B0B",
  Zig: "#ec915c",
  Dart: "#00B4AB",
  Lua: "#000080",
};

export const LANGUAGES = [
  "all",
  "Python",
  "TypeScript",
  "JavaScript",
  "Rust",
  "Go",
  "C++",
  "Java",
  "C#",
  "Swift",
  "Kotlin",
  "Ruby",
  "Zig",
];

export function formatStars(n) {
  if (n >= 1000) return (n / 1000).toFixed(n >= 10000 ? 0 : 1) + "k";
  return String(n);
}
