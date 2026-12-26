// Builds the RSS feed: new supernovae, plus each weekly sky report.

import { deltaMag, formatRatio, spikeClass } from "../src/supernova.js";

const SITE = "https://www.gitobservatory.com";

const esc = (s) =>
  String(s)
    .replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c])
    // Control characters are not allowed in XML, even escaped.
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "");

const number = (n) => Math.round(n).toLocaleString("en-US");

function item({ id, title, link, text, date }) {
  return `<item>
<title>${esc(title)}</title>
<link>${esc(link)}</link>
<guid isPermaLink="false">${esc(id)}</guid>
<pubDate>${new Date(date).toUTCString()}</pubDate>
<description>${esc(text)}</description>
</item>`;
}

const supernovaItem = (s) =>
  item({
    id: `supernova:${s.date}:${s.fullName}`,
    title: `${s.name}: ${s.fullName} is ${formatRatio(s.ratio)}× its usual brightness`,
    link: `${SITE}/?scope=${s.fullName}`,
    text:
      `${spikeClass(s.ratio).label}, Δ${deltaMag(s.ratio)} mag. ` +
      `+${number(s.gained)} stars in a day, against a lifetime average of ${s.baseline >= 10 ? number(s.baseline) : s.baseline.toFixed(1)} a day. ` +
      `${s.description ? `${s.description} ` : ""}https://github.com/${s.fullName}`,
    date: s.recordedAt,
  });

const reportItem = (r) =>
  item({
    id: `report:${r.week}`,
    title: `Sky report: week ending ${r.week}`,
    link: `${SITE}/?report=${r.week}`,
    text:
      `${r.repos} repositories charted over ${r.nights.length} nights. ` +
      `Brightest: ${r.brightest[0].fullName}, +${number(r.brightest[0].gained)} stars. ` +
      (r.supernovae.length
        ? `Strongest new supernova: ${r.supernovae[0].fullName}, ${formatRatio(r.supernovae[0].ratio)}× its usual brightness.`
        : "No new supernovae."),
    date: r.publishedAt,
  });

export function buildFeed(supernovae, reports, now) {
  const items = [
    ...supernovae.map((s) => [s.recordedAt, supernovaItem(s)]),
    ...reports.map((r) => [r.publishedAt, reportItem(r)]),
  ].sort(([a], [b]) => new Date(b) - new Date(a));
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>The Observatory: supernovae</title>
<link>${SITE}/</link>
<atom:link href="${SITE}/feed.xml" rel="self" type="application/rss+xml"/>
<description>GitHub repositories suddenly gaining stars at 10× their lifetime average or more, and a weekly sky report.</description>
<language>en</language>
<lastBuildDate>${now.toUTCString()}</lastBuildDate>
${items.map(([, xml]) => xml).join("\n")}
</channel>
</rss>
`;
}
