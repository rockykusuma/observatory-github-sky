// A supernova is a star suddenly shining far brighter than its baseline.
// Here: stars gained in a day vs. the repo's lifetime stars-per-day average.
// A 50× spike means one day alone delivered fifty ordinary days of growth.
// Shared by Supernova Watch, the RSS feed and the weekly report.

export const FLARE = 3; // below this, it's just a bright day, not an event
export const NOVA = 10; // the feed and the report only announce these and up

// A repo that keeps erupting is announced once, until it has been calm this long.
const CALM_DAYS = 14;
const DAY_MS = 864e5;

export function spikeClass(ratio) {
  if (ratio >= 100) return { label: "Type Ia", note: "a once-in-a-lifetime detonation" };
  if (ratio >= 30) return { label: "Type II", note: "core collapse — massive brightening" };
  if (ratio >= NOVA) return { label: "Nova", note: "a violent outburst" };
  return { label: "Flare", note: "unusually bright tonight" };
}

// Astronomical magnitude change: Δm = 2.5·log10(brightness ratio).
export const deltaMag = (ratio) => (2.5 * Math.log10(ratio)).toFixed(1);

export const formatRatio = (ratio) => (ratio >= 10 ? Math.round(ratio) : ratio.toFixed(1));

/** SN, date, then a letter by rank, as real supernovae are named. */
export const designation = (date, rank) => `SN ${date}${String.fromCharCode(65 + rank)}`;

/**
 * Repos in a daily chart that spiked at least `min` times their baseline,
 * strongest first. Repos without a known createdAt are skipped.
 */
export function detectSpikes(repos, at, min) {
  return repos
    .filter((r) => r.gained && r.stars > 0 && r.createdAt)
    .map((r) => {
      const ageDays = Math.max(1, (new Date(at) - new Date(r.createdAt)) / DAY_MS);
      const baseline = r.stars / ageDays;
      return { ...r, baseline, ratio: r.gained / Math.max(0.1, baseline) };
    })
    .filter((r) => r.ratio >= min)
    .sort((a, b) => b.ratio - a.ratio);
}

/** Every new supernova across recorded nights (oldest first), named by its rank that night. */
export function newSupernovae(nights) {
  const lastSeen = new Map();
  return nights.flatMap((night) =>
    detectSpikes(night.daily, night.recordedAt, NOVA).flatMap((r, rank) => {
      const before = lastSeen.get(r.fullName);
      lastSeen.set(r.fullName, night.date);
      if (before && new Date(night.date) - new Date(before) <= CALM_DAYS * DAY_MS) return [];
      return [{
        name: designation(night.date, rank),
        date: night.date,
        recordedAt: night.recordedAt,
        fullName: r.fullName,
        description: r.description,
        gained: r.gained,
        ratio: r.ratio,
        baseline: r.baseline,
      }];
    })
  );
}
