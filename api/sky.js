// Shareable constellations. The only server code in the project: link previews
// and README badges are fetched by machines that don't run JavaScript.
//
//   /sky/<user>             a page with preview tags that sends people to Your Sky
//   /sky/<user>/card.png    1200 × 630 image for link previews and downloads
//   /sky/<user>/badge.svg   smaller image for a profile README
//
// Paths are mapped in vercel.json. Set GITHUB_TOKEN (no scopes needed) in the
// Vercel project: without it, GitHub's anonymous limits are shared with
// everyone else on Vercel's servers and pictures will often be unavailable.

import { fileURLToPath } from "node:url";
import { Resvg } from "@resvg/resvg-js";
import { searchUrl, toRepo } from "../src/catalog.js";
import { drawSky, STAR_FETCH, starQuery } from "../src/constellation.js";

const USERNAME = /^[a-z\d](?:[a-z\d-]{0,38})$/i;

const font = (file) => fileURLToPath(new URL(`./_fonts/${file}`, import.meta.url));
const FONTS = {
  loadSystemFonts: false,
  defaultFontFamily: "JetBrains Mono",
  fontFiles: ["Fraunces-SemiBold.ttf", "JetBrainsMono-Regular.ttf", "JetBrainsMono-Bold.ttf"].map(font),
};

// Vercel's CDN answers repeat requests, so each account costs about one GitHub
// search a day however often its picture is viewed.
const DAY = "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800";
const HOUR = "public, max-age=600, s-maxage=3600";
const MINUTE = "public, max-age=0, s-maxage=60";

/** @returns repos, or null when there is no such account; throws when GitHub won't answer */
async function fetchStars(user) {
  const token = process.env.GITHUB_TOKEN;
  const res = await fetch(searchUrl(starQuery(user), { perPage: STAR_FETCH }), {
    headers: {
      Accept: "application/vnd.github+json",
      "User-Agent": "observatory-sky",
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    signal: AbortSignal.timeout(8000),
  });
  if (res.status === 422) return null; // how search reports an unknown user
  if (!res.ok) throw new Error(`GitHub API ${res.status}`);
  return (await res.json()).items.map(toRepo);
}

const reply = (body, type, cache, status = 200) =>
  new Response(body, { status, headers: { "Content-Type": type, "Cache-Control": cache } });

// `user` is a validated username, and a parsed URL's origin can't hold quotes
// or angle brackets, so both are safe to place in the markup.
function page(user, origin) {
  const title = `${user}'s sky — The Observatory`;
  const text = `${user}'s GitHub repositories, drawn as a constellation. What does yours look like?`;
  const app = `/?observer=${user}`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${text}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="The Observatory">
<meta property="og:url" content="${origin}/sky/${user}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${text}">
<meta property="og:image" content="${origin}/sky/${user}/card.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${user}'s GitHub repositories as a constellation">
<meta name="twitter:card" content="summary_large_image">
<style>body{background:#05070f;color:#98a2c3;font:16px monospace;display:grid;place-items:center;min-height:100vh;margin:0}a{color:#f5c451}</style>
<script>location.replace("${app}")</script>
</head>
<body><a href="${app}">Open ${user}'s sky</a></body>
</html>
`;
}

export async function GET(request) {
  const { searchParams, origin } = new URL(request.url);
  const user = searchParams.get("user") ?? "";
  const view = searchParams.get("view");
  if (!USERNAME.test(user)) return reply("Not a GitHub username.", "text/plain; charset=utf-8", HOUR, 404);

  if (view === "page") return reply(page(user, origin), "text/html; charset=utf-8", DAY);
  if (view !== "card" && view !== "badge") return reply("Not found.", "text/plain; charset=utf-8", HOUR, 404);

  let sky;
  let cache = DAY;
  let status = 200;
  try {
    const repos = await fetchStars(user);
    if (repos) sky = { login: user, repos };
    else {
      sky = { login: user, repos: [], message: "no observer by that name" };
      cache = HOUR;
      status = 404;
    }
  } catch (e) {
    console.error(`sky/${user}: ${e.message}`);
    // Still a picture, so an embed never shows as broken; retried within a minute.
    sky = { login: user, repos: [], message: "clouds tonight, back shortly" };
    cache = MINUTE;
  }

  const svg = drawSky(view, sky);
  if (view === "badge") return reply(svg, "image/svg+xml; charset=utf-8", cache, status);
  return reply(new Resvg(svg, { font: FONTS }).render().asPng(), "image/png", cache, status);
}
