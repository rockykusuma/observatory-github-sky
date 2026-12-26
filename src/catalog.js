// What the sky is made of: the queries behind each section, and the shape repos
// are stored in. Shared by the browser and the recorder (scripts/), so a saved
// result is always the answer to the same question the page would have asked.

const pad = (n) => String(n).padStart(2, "0");

export function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

/** GitHub API repo → the fields the Observatory uses. */
export function toRepo(r) {
  return {
    id: r.id,
    name: r.name,
    fullName: r.full_name,
    owner: r.owner?.login ?? "",
    avatar: r.owner?.avatar_url ?? "",
    url: r.html_url,
    description: r.description,
    stars: r.stargazers_count,
    forks: r.forks_count ?? 0,
    openIssues: r.open_issues_count ?? 0,
    language: r.language,
    createdAt: r.created_at,
    pushedAt: r.pushed_at,
    topics: (r.topics || []).slice(0, 5),
  };
}

const API = "https://api.github.com";

export const repoUrl = (fullName) => `${API}/repos/${fullName}`;

export const searchUrl = (q, { sort = "stars", perPage }) =>
  `${API}/search/repositories?q=${encodeURIComponent(q)}&sort=${sort}&order=desc&per_page=${perPage}`;

// ---------- Newborn Stars ----------
export const NEWBORN_WINDOWS = [
  { id: "day", label: "Tonight", days: 2, note: "repos born in the last 48 hours" },
  { id: "week", label: "This Week", days: 7, note: "repos born in the last 7 days" },
  { id: "month", label: "This Month", days: 30, note: "repos born in the last 30 days" },
  { id: "year", label: "This Year", days: 365, note: "repos born in the last 365 days" },
];

export function bornQuery({ from, to, language, topic }) {
  let q = to ? `created:${from}..${to}` : `created:>${from}`;
  if (language && language !== "all") q += ` language:"${language}"`;
  if (topic && topic !== "all") q += ` topic:${topic}`;
  return q;
}

// ---------- AI Nebula ----------
// A cluster of the sky's AI stars. GitHub search OR-matches these terms across
// name / description / topics; sorting by stars surfaces the field's giants.
const AI_QUERY =
  "llm OR machine-learning OR deep-learning OR generative-ai OR ai-agents OR neural-network";

export const AI_MODES = [
  { id: "alltime", label: "All-Time Giants", note: "the most-starred AI repositories ever" },
  { id: "year", label: "This Year", note: "top AI repos born in the last 365 days", days: 365 },
  { id: "fresh", label: "Fresh · 90d", note: "AI repos born in the last 90 days", days: 90 },
];

export const aiQuery = ({ days }) => (days ? `${AI_QUERY} created:>${daysAgo(days)}` : AI_QUERY);

// Over-fetch so the quality guard can drop junk and still fill the list.
export const AI_FETCH = 40;

// GitHub's star ranking occasionally floats star-inflated / spam repos to the
// top. Drop known offenders, plus anything that reads as fake: no description,
// no topics, and suspiciously few forks for its star count (real giants are
// forked heavily). This keeps the nebula full of actual projects.
const AI_DENYLIST = new Set(["affaan-m/ecc", "multica-ai/andrej-karpathy-skills"]);

export function looksLegit(r) {
  if (AI_DENYLIST.has(r.fullName.toLowerCase())) return false;
  // Obvious star-farm: tens of thousands of stars but almost no forks. Any
  // genuine repo this popular has thousands of forks. Conservative thresholds
  // so legit fresh/viral repos are never caught.
  if (r.stars > 40000 && r.forks < 300) return false;
  return true;
}

// ---------- Deep Field ----------
export const DEEP_FIELD_FETCH = 60;

export function deepFieldQuery(language) {
  let q = `created:>${daysAgo(90)} stars:40..400 fork:false`;
  if (language && language !== "all") q += ` language:"${language}"`;
  return q;
}

// ---------- This Night in History & the Almanac ----------
export const FIRST_YEAR = 2008;

/** Every past year with a sky to look back on, newest first. */
export function pastYears(year) {
  return Array.from({ length: year - FIRST_YEAR }, (_, i) => year - 1 - i);
}

/** Dates within three nights of month/day in a given year. */
export function nightWindow(year, month, day) {
  const mk = (d) => new Date(Date.UTC(year, month - 1, day + d)).toISOString().slice(0, 10);
  return { from: mk(-3), to: mk(3) };
}

/** The exact date the Almanac looks up; Feb 29 borrows the night before. */
export function almanacDate(year, month, day) {
  return `${year}-${month === 2 && day === 29 ? "02-28" : `${pad(month)}-${pad(day)}`}`;
}

// Pick 3 deterministic candidate years for a date, so every visitor sees the
// same almanac entry on a given day.
export function almanacYears(year, month, day) {
  const start = 2009;
  const span = year - start;
  const doy = (Date.UTC(year, month - 1, day) - Date.UTC(year, 0, 0)) / 864e5;
  const years = new Set();
  let k = doy * 7 + 3;
  while (years.size < 3 && years.size < span) {
    years.add(start + (k % span));
    k = k * 31 + 7;
  }
  return [...years];
}

export const nightFile = (month, day) => `nights/${pad(month)}-${pad(day)}.json`;

// ---------- Eclipse Watch & the Spectrograph ----------
export const RIVALRIES = [
  { label: "Vue vs React", a: "vuejs/vue", b: "facebook/react" },
  { label: "PyTorch vs TensorFlow", a: "pytorch/pytorch", b: "tensorflow/tensorflow" },
  { label: "Deno vs Node", a: "denoland/deno", b: "nodejs/node" },
  { label: "Zed vs VS Code", a: "zed-industries/zed", b: "microsoft/vscode" },
];

// The first one opens with the page, so it's a young repo: if the saved copy is
// missing, its star history costs a visitor few requests.
export const SPECTRO_PRESETS = ["karpathy/nanoGPT", "facebook/react", "rust-lang/rust", "excalidraw/excalidraw"];

// GitHub's star history comes in weeks, newest first, 30 to a page, back to the
// week the repo was created. So a repo costs one request per 30 weeks of age.
const HISTORY_WEEKS = 30;
const HISTORY_PAGE_CAP = 100;
const WEEK_MS = 7 * 864e5;
const CURVE_POINTS = 150; // plenty for the chart, and keeps the saved copies small

/** Every page of a repo's star history. */
export function starHistoryUrls({ fullName, createdAt }, now = Date.now()) {
  // One extra week, because GitHub's weeks start on Sunday whenever the repo was born.
  const weeks = Math.ceil((now - new Date(createdAt)) / WEEK_MS) + 1;
  const pages = Math.min(HISTORY_PAGE_CAP, Math.max(1, Math.ceil(weeks / HISTORY_WEEKS)));
  return Array.from({ length: pages }, (_, i) => `${repoUrl(fullName)}/stargazers/history?page=${i + 1}`);
}

/** Pages of weekly counts → cumulative points { t, s }: s stars by time t, oldest first. */
export function starCurve(pages) {
  let s = 0;
  const points = pages
    .flat()
    .sort((a, b) => a.week - b.week)
    .map(({ week, total }) => {
      const point = { t: new Date(week * 1000).toISOString(), s };
      s += total;
      return point;
    })
    .filter((p) => p.s > 0);
  const step = Math.ceil(points.length / CURVE_POINTS);
  return points.filter((_, i) => i % step === 0);
}
