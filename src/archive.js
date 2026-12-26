// The Observatory's own memory: trending charts recorded several times a day by
// .github/workflows/record-sky.yml and committed to the `sky-data` branch.
// GitHub serves the files as static JSON, so reading them costs no API quota.

const BASE =
  import.meta.env.VITE_SKY_DATA_URL ||
  "https://raw.githubusercontent.com/rockykusuma/observatory-github-sky/sky-data";

const inFlight = new Map();

function load(path) {
  if (!inFlight.has(path)) {
    const request = fetch(`${BASE}/${path}`).then((res) => {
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
  return night.daily.map((r) => {
    const [owner, name] = r.fullName.split("/");
    return {
      ...r,
      owner,
      name,
      url: `https://github.com/${r.fullName}`,
      avatar: `https://avatars.githubusercontent.com/${owner}?size=128`,
    };
  });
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
