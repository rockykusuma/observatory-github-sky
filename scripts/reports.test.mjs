import assert from "node:assert/strict";
import { test } from "node:test";
import { weekEnding, weeklyReport } from "../src/report.js";
import { newSupernovae } from "../src/supernova.js";
import { buildFeed } from "./feed.mjs";

// 100 days old with 1,000 stars: a baseline of 10 a day.
const repo = (fullName, gained, at) => ({
  fullName, gained, stars: 1000, language: "Rust", description: "a < b & c",
  createdAt: new Date(new Date(at) - 100 * 864e5).toISOString(),
});
const night = (date, gains) => {
  const recordedAt = `${date}T22:43:00.000Z`;
  return { date, recordedAt, daily: Object.entries(gains).map(([name, g]) => repo(name, g, recordedAt)) };
};

test("announces an eruption once, and again only after two calm weeks", () => {
  const found = newSupernovae([
    night("2026-12-01", { "a/a": 500, "b/b": 900, "c/c": 50 }),
    night("2026-12-02", { "a/a": 600 }),
    night("2026-12-16", { "a/a": 600 }),
    night("2026-12-31", { "a/a": 600 }),
  ]);
  assert.deepEqual(found.map((s) => [s.name, s.fullName, Math.round(s.ratio)]), [
    ["SN 2026-12-01A", "b/b", 90],
    ["SN 2026-12-01B", "a/a", 50],
    ["SN 2026-12-31A", "a/a", 60],
  ]);
});

test("weeks run Monday to Sunday", () => {
  assert.equal(weekEnding("2026-12-21"), "2026-12-27");
  assert.equal(weekEnding("2026-12-27"), "2026-12-27");
  assert.equal(weekEnding("2026-12-28"), "2027-01-03");
});

test("sums a week per repo", () => {
  const nights = [night("2026-12-26", { "a/a": 10, "b/b": 30 }), night("2026-12-27", { "b/b": 5, "a/a": 40 })];
  const r = weeklyReport("2026-12-27", nights, []);
  assert.equal(r.gained, 85);
  assert.deepEqual(r.brightest.map((x) => [x.fullName, x.gained, x.nights, x.bestRank]), [["a/a", 50, 2, 1], ["b/b", 35, 2, 1]]);
  assert.deepEqual(r.languages, [{ name: "Rust", count: 2 }]);
});

test("the feed escapes text and lists the newest first", () => {
  const nights = [night("2026-12-26", { "a/a": 500 }), night("2026-12-27", { "b/b": 500 })];
  const supernovae = newSupernovae(nights);
  const report = { ...weeklyReport("2026-12-27", nights, supernovae), publishedAt: "2026-12-28T05:17:00Z" };
  const xml = buildFeed(supernovae, [report], new Date("2026-12-28T05:17:00Z"));
  const titles = [...xml.matchAll(/<item>\n<title>(.*?)</g)].map((m) => m[1]);
  assert.match(titles[0], /^Sky report/);
  assert.match(titles[1], /b\/b is 50×/);
  assert.match(titles[2], /a\/a/);
  assert.match(xml, /a &lt; b &amp; c/);
});
