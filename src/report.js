// The weekly sky report, summed up from a week of recorded nights.

/** The Sunday that closes a date's week (weeks run Monday to Sunday, UTC). */
export function weekEnding(date) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + ((7 - d.getUTCDay()) % 7));
  return d.toISOString().slice(0, 10);
}

/**
 * @param {string} week         the Sunday it ends on, YYYY-MM-DD
 * @param {object[]} nights     that week's day files, oldest first
 * @param {object[]} supernovae that week's new supernovae (see supernova.js)
 */
export function weeklyReport(week, nights, supernovae) {
  const repos = new Map();
  for (const night of nights) {
    night.daily.forEach((r, i) => {
      const seen = repos.get(r.fullName) ?? { nights: 0, gained: 0, bestRank: Infinity };
      repos.set(r.fullName, {
        fullName: r.fullName,
        description: r.description,
        language: r.language,
        stars: r.stars,
        nights: seen.nights + 1,
        gained: seen.gained + (r.gained ?? 0),
        bestRank: Math.min(seen.bestRank, i + 1),
      });
    });
  }
  const all = [...repos.values()].sort((a, b) => b.gained - a.gained);

  const languages = {};
  for (const r of all) if (r.language) languages[r.language] = (languages[r.language] ?? 0) + 1;

  return {
    v: 1,
    week,
    nights: nights.map((n) => n.date),
    repos: all.length,
    gained: all.reduce((sum, r) => sum + r.gained, 0),
    brightest: all.slice(0, 5),
    supernovae: [...supernovae].sort((a, b) => b.ratio - a.ratio).slice(0, 5),
    languages: Object.entries(languages)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5),
  };
}
