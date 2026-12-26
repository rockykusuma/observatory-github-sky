// Serves /feed.xml. The recorder writes the feed to the sky-data branch, but
// GitHub serves files there as plain text, which some feed readers refuse.

const FEED = "https://raw.githubusercontent.com/rockykusuma/observatory-github-sky/sky-data/feed.xml";

export async function GET() {
  const res = await fetch(FEED, { signal: AbortSignal.timeout(8000) }).catch(() => null);
  if (!res?.ok) {
    // An error tells readers to try later; an empty feed could look like deleted items.
    return new Response("The feed is out of reach right now.", { status: 503, headers: { "Retry-After": "600" } });
  }
  return new Response(await res.text(), {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=900, s-maxage=1800, stale-while-revalidate=86400",
    },
  });
}
