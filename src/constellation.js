// A GitHub account drawn as a constellation. Used by Your Sky in the browser and
// by api/sky.js for link previews and profile badges, so they always match.

export const MAX_STARS = 10;

// Deterministic pseudo-random from a repo id — stars keep their positions.
const jitter = (seed, salt) => {
  let h = (seed * 2654435761 + salt * 40503) % 2147483647;
  h = (h * 48271) % 2147483647;
  return h / 2147483647;
};

export const starQuery = (login) => `user:${login}`;
export const STAR_FETCH = 30;

/** Repos worth drawing, brightest first. */
export const visibleStars = (repos) => repos.filter((r) => r.stars > 0);

/** Place an account's brightest repos in a width × height patch of sky. */
export function layoutStars(repos, { width, height, pad, scale = 1 }) {
  const top = repos.slice(0, MAX_STARS);
  const max = Math.max(1, ...top.map((r) => r.stars));
  return top.map((repo, i) => ({
    repo,
    x: pad + ((i + jitter(repo.id, 1) * 0.8) / top.length) * (width - pad * 2),
    y: pad + jitter(repo.id, 2) * (height - pad * 2),
    r: (3 + Math.sqrt(repo.stars / max) * 9) * scale,
  }));
}

export const starLabel = (name) => (name.length > 14 ? name.slice(0, 13) + "…" : name);

export function formatStars(n) {
  if (n >= 1000) return (n / 1000).toFixed(n >= 10000 ? 0 : 1) + "k";
  return String(n);
}

// ---------- standalone SVG ----------

const esc = (s) =>
  String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const SERIF = "Fraunces, Georgia, serif";
const MONO = "'JetBrains Mono', ui-monospace, Menlo, monospace";

const SIZES = {
  // Link previews: 1200 × 630 is what social sites crop to.
  card: { width: 1200, height: 630, margin: 64, title: 60, small: 24, label: 19, scale: 1.9, top: 170, bottom: 120 },
  // Profile README: sits inline among other content.
  badge: { width: 640, height: 280, margin: 28, title: 26, small: 12, label: 11, scale: 1, top: 62, bottom: 44 },
};

/** Faint fixed background stars, the same for everyone. */
function dust(width, height) {
  // Steps by irrational fractions, which scatter evenly without clumps or rows.
  return Array.from({ length: 70 }, (_, i) => {
    const [x, y, o] = [((i * 0.754877) % 1) * width, ((i * 0.56984) % 1) * height, 0.12 + ((i * 0.618034) % 1) * 0.4];
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(width / 1000).toFixed(2)}" fill="#e8ecf8" opacity="${o.toFixed(2)}"/>`;
  }).join("");
}

const glow = (id, color) =>
  `<radialGradient id="${id}"><stop offset="0.3" stop-color="${color}" stop-opacity="0.35"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;

/** Drawn rather than typed: not every font has a ★. */
function starMark(x, baseline, size) {
  const [cx, cy] = [x + size * 0.42, baseline - size * 0.34];
  const points = Array.from({ length: 10 }, (_, i) => {
    const [a, r] = [(i * Math.PI) / 5 - Math.PI / 2, size * (i % 2 ? 0.19 : 0.46)];
    return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
  });
  return `<polygon points="${points.join(" ")}" fill="#f5c451"/>`;
}

/**
 * The whole picture as an SVG string.
 * @param {"card"|"badge"} kind
 * @param {{ login: string, repos: object[], message?: string }} sky  message replaces the stars
 */
export function drawSky(kind, { login, repos, message }) {
  const { width, height, margin, title, small, label, scale, top, bottom } = SIZES[kind];
  const area = { width, height: height - top - bottom, pad: margin, scale };
  const stars = visibleStars(repos);
  const placed = layoutStars(stars, area);
  const note = message ?? (stars.length ? null : "no stars charted here yet");

  const lines = placed
    .slice(1)
    .map((s, i) => `<line x1="${placed[i].x.toFixed(1)}" y1="${placed[i].y.toFixed(1)}" x2="${s.x.toFixed(1)}" y2="${s.y.toFixed(1)}"/>`)
    .join("");
  const points = placed
    .map(({ repo, x, y, r }, i) => {
      const color = i === 0 ? "#f5c451" : "#e8ecf8";
      // Keep names of stars near an edge inside the picture.
      const half = starLabel(repo.name).length * label * 0.31;
      const lx = Math.min(width - margin / 2 - half, Math.max(margin / 2 + half, x));
      return (
        `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(r * 3).toFixed(1)}" fill="url(#${i === 0 ? "gold" : "silver"})"/>` +
        `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${color}"/>` +
        `<text x="${lx.toFixed(1)}" y="${(y - r - label * 0.6).toFixed(1)}" font-size="${label}" text-anchor="middle" fill="#98a2c3">${esc(starLabel(repo.name))}</text>`
      );
    })
    .join("");

  const total = stars.reduce((a, r) => a + r.stars, 0);
  const baseline = height - margin * 0.75;
  const summary = stars.length
    ? starMark(margin, baseline, small) +
      `<text x="${margin + small * 1.2}" y="${baseline}" font-size="${small}" fill="#f5c451">${formatStars(total)} combined light</text>`
    : "";
  const heading = `${login}'s sky`;
  const headingSize = Math.min(title, (width - margin * 2) / (heading.length * 0.6)); // long names shrink to fit

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(`${login}'s GitHub repositories as a constellation`)}">` +
    `<defs><linearGradient id="night" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#05070f"/><stop offset="1" stop-color="#1a1c3a"/></linearGradient>` +
    glow("gold", "#f5c451") + glow("silver", "#e8ecf8") + `</defs>` +
    `<rect width="${width}" height="${height}" rx="${kind === "badge" ? 14 : 0}" fill="url(#night)"/>` +
    dust(width, height) +
    `<text x="${margin}" y="${margin + title * 0.7}" font-family="${SERIF}" font-weight="600" font-size="${headingSize.toFixed(1)}" fill="#e8ecf8">${esc(heading)}</text>` +
    `<g font-family="${MONO}">` +
    `<g transform="translate(0 ${top})"><g stroke="#94a3d8" stroke-opacity="0.45" stroke-width="${scale}">${lines}</g>${points}` +
    (note ? `<text x="${width / 2}" y="${area.height / 2}" font-size="${small * 1.2}" text-anchor="middle" fill="#98a2c3">${esc(note)}</text>` : "") +
    `</g>` +
    summary +
    `<text x="${width - margin}" y="${baseline}" font-size="${small}" text-anchor="end" fill="#98a2c3">gitobservatory.com</text>` +
    `</g></svg>`
  );
}
