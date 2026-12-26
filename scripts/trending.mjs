// Parses github.com/trending without a DOM, so the recorder needs no
// dependencies. (The browser has its own DOMParser version in src/api.js.)

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

function text(html) {
  return html
    .replace(/<[^>]*>/g, "")
    .replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (m, hex, dec, name) => {
      if (hex) return String.fromCodePoint(parseInt(hex, 16));
      if (dec) return String.fromCodePoint(+dec);
      return ENTITIES[name.toLowerCase()] ?? m;
    })
    .replace(/\s+/g, " ")
    .trim();
}

const count = (s) => parseInt(s.replace(/\D/g, ""), 10) || 0;

/** @returns {{fullName, description, language, stars, forks, gained}[]} in chart order */
export function parseTrending(html) {
  const rows = html.match(/<article\b[^>]*class="[^"]*\bBox-row\b[\s\S]*?<\/article>/g) ?? [];
  return rows.flatMap((row) => {
    const heading = row.match(/<h2\b[\s\S]*?<\/h2>/)?.[0] ?? "";
    const fullName = heading.match(/\shref="\/([^"/]+\/[^"/]+)"/)?.[1];
    if (!fullName) return [];

    const link = (kind) =>
      count(text(row.match(new RegExp(`<a\\b[^>]*href="/[^"]+/${kind}"[^>]*>([\\s\\S]*?)</a>`))?.[1] ?? ""));
    const description = row.match(/<p\b[^>]*>([\s\S]*?)<\/p>/)?.[1];
    const language = row.match(/itemprop="programmingLanguage"[^>]*>([\s\S]*?)</)?.[1];
    const gained = text(row).match(/([\d,]+) stars? (?:today|this week|this month)/)?.[1];

    return [{
      fullName,
      description: description ? text(description) || null : null,
      language: language ? text(language) : null,
      stars: link("stargazers"),
      forks: link("forks"),
      gained: gained ? count(gained) : null,
    }];
  });
}
