import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { recordSky } from "./record-sky.mjs";
import { starHistoryUrls } from "../src/catalog.js";
import { parseTrending } from "./trending.mjs";

// Two rows saved from the real page on 2026-12-26, with icons removed.
const page = await readFile(new URL("./fixtures/trending.html", import.meta.url), "utf8");

const repo = {
  id: 1, name: "b", full_name: "a/b", owner: { login: "a", avatar_url: "" }, html_url: "https://github.com/a/b",
  stargazers_count: 250, forks_count: 9, created_at: "2026-01-01T00:00:00Z",
};

// Newest first, as GitHub sends them.
const weeks = [
  { week: Date.UTC(2026, 0, 18) / 1000, total: 5 },
  { week: Date.UTC(2026, 0, 11) / 1000, total: 0 },
  { week: Date.UTC(2026, 0, 4) / 1000, total: 7 },
];

const fakeFetch = (overrides = {}, seen = []) => async (url) => {
  seen.push(decodeURIComponent(url));
  for (const [part, respond] of Object.entries(overrides)) if (url.includes(part)) return respond();
  if (url.includes("/search/")) return Response.json({ items: [repo] });
  if (url.includes("/stargazers/history")) return Response.json(url.endsWith("page=1") ? weeks : []);
  if (url.startsWith("https://api.github.com/")) return Response.json(repo);
  return new Response(page);
};

const record = (dir, opts) => recordSky(dir, { retryMs: 0, searchGapMs: 0, ...opts });

async function withDir(fn) {
  const dir = await mkdtemp(join(tmpdir(), "sky-"));
  try {
    await fn(dir, async (f) => JSON.parse(await readFile(join(dir, f), "utf8")));
  } finally {
    await rm(dir, { recursive: true });
  }
}

test("reads a chart row from GitHub's markup", () => {
  const repos = parseTrending(page);
  assert.equal(repos.length, 2);
  assert.deepEqual(repos[0], {
    fullName: "Thysrael/Horizon",
    description:
      "📡 Your own AI-powered news radar. Generates daily briefings in English & Chinese. | 用 AI 构建你专属的新闻雷达",
    language: "Python",
    stars: 19048,
    forks: 2667,
    gained: 1295,
  });
});

test("copes with a row that has no description or language", () => {
  const [r] = parseTrending(
    '<article class="Box-row"><h2><a class="Link" href="/a/b">b</a></h2>' +
      '<a href="/a/b/stargazers">12</a><a href="/a/b/forks">0</a> 1 star today</article>'
  );
  assert.deepEqual(r, { fullName: "a/b", description: null, language: null, stars: 12, forks: 0, gained: 1 });
});

test("keeps one file per day; later runs the same day replace it", () =>
  withDir(async (dir, json) => {
    const at = (iso) => record(dir, { fetch: fakeFetch(), now: new Date(iso) });
    await at("2026-12-26T05:17:00Z");
    await at("2026-12-26T22:43:00Z");
    await at("2026-12-27T05:17:00Z");
    assert.deepEqual((await json("index.json")).days, ["2026-12-26", "2026-12-27"]);
    const day = await json("days/2026-12-26.json");
    assert.equal(day.recordedAt, "2026-12-26T22:43:00.000Z");
    assert.equal(day.daily[0].createdAt, "2026-01-01T00:00:00Z");
    assert.equal(day.weekly.length, 2);
  }));

test("writes nothing when a chart can't be read", () =>
  withDir(async (dir) => {
    const fetch = fakeFetch({ "since=weekly": () => new Response("<html>redesigned</html>") });
    await assert.rejects(record(dir, { fetch }), /weekly trending/);
    assert.deepEqual(await readdir(dir), []);
  }));

test("keeps the night when a birth date lookup fails", () =>
  withDir(async (dir, json) => {
    const fetch = fakeFetch({ "/repos/": () => new Response("", { status: 403 }) });
    await record(dir, { fetch, now: new Date("2026-12-26T22:43:00Z") });
    assert.equal((await json("days/2026-12-26.json")).daily[0].createdAt, null);
  }));

test("saves what the main sections need", () =>
  withDir(async (dir, json) => {
    await record(dir, { fetch: fakeFetch() });
    const s = await json("snapshot.json");
    assert.deepEqual(Object.keys(s.newborn), ["2", "7", "30", "365"]);
    assert.deepEqual(Object.keys(s.ai), ["alltime", "year", "fresh"]);
    assert.equal(s.deepField[0].fullName, "a/b");
    assert.equal(s.trending.daily.length, 2);
    assert.ok(s.repos["thysrael/horizon"] && s.repos["facebook/react"]);
    assert.deepEqual(s.starHistory["facebook/react"], [
      { t: "2026-01-11T00:00:00.000Z", s: 7 },
      { t: "2026-01-18T00:00:00.000Z", s: 7 },
    ]);
  }));

test("reads star history back to a repo's first week", () => {
  const pages = (createdAt) => starHistoryUrls({ fullName: "a/b", createdAt }, Date.parse("2026-12-26T00:00:00Z")).length;
  assert.equal(pages("2026-12-25T00:00:00Z"), 1);
  assert.equal(pages("2013-05-24T00:00:00Z"), 24);
});

test("leaves star history out when a page of it is refused", () =>
  withDir(async (dir, json) => {
    const fetch = fakeFetch({ "/stargazers/history": () => new Response("", { status: 403 }) });
    const warn = console.warn;
    console.warn = () => {};
    try {
      await record(dir, { fetch });
    } finally {
      console.warn = warn;
    }
    assert.deepEqual((await json("snapshot.json")).starHistory, {});
  }));

test("keeps the day even when the other sections fail, and reports the failure", () =>
  withDir(async (dir, json) => {
    const fetch = fakeFetch({ "/search/": () => new Response("", { status: 503 }) });
    await assert.rejects(record(dir, { fetch, now: new Date("2026-12-26T22:43:00Z") }), /503/);
    assert.deepEqual((await json("index.json")).days, ["2026-12-26"]);
    assert.ok(!(await readdir(dir)).includes("snapshot.json"));
  }));

test("looks back from the days around now, once a year each", () =>
  withDir(async (dir, json) => {
    const at = async (iso) => {
      const seen = [];
      await record(dir, { fetch: fakeFetch({}, seen), now: new Date(iso) });
      return seen.filter((u) => /created:\d{4}-\S+\.\./.test(u)).length;
    };
    const perNight = (year) => year - 2008 + 3;
    // New Year's Eve: the 30th and 31st look back from 2026, the 1st from 2027.
    assert.equal(await at("2026-12-31T05:17:00Z"), 2 * perNight(2026) + perNight(2027));
    assert.equal((await json("nights/12-31.json")).year, 2026);
    assert.equal((await json("nights/01-01.json")).year, 2027);
    assert.equal((await json("nights/01-01.json")).brightest["2026"].fullName, "a/b");
    assert.equal(await at("2026-12-31T22:43:00Z"), 0);
    assert.equal(await at("2027-01-01T05:17:00Z"), perNight(2027)); // only the 2nd is new; the 31st is kept
  }));

test("publishes the feed and reports from finished days only", () =>
  withDir(async (dir, json) => {
    const at = (iso) => record(dir, { fetch: fakeFetch(), now: new Date(iso) });
    const feed = () => readFile(join(dir, "feed.xml"), "utf8");
    await at("2026-12-26T22:43:00Z");
    assert.doesNotMatch(await feed(), /<item>/);
    await at("2026-12-27T22:43:00Z");
    assert.match(await feed(), /SN 2026-12-26A/);
    assert.deepEqual((await json("reports/index.json")).weeks, []);
    await at("2026-12-28T05:17:00Z"); // Monday: the week has closed
    assert.deepEqual((await json("reports/index.json")).weeks, ["2026-12-27"]);
    assert.deepEqual((await json("reports/2026-12-27.json")).nights, ["2026-12-26", "2026-12-27"]);
    assert.match(await feed(), /Sky report: week ending 2026-12-27/);
    await at("2026-12-28T11:17:00Z");
    assert.equal((await json("reports/2026-12-27.json")).publishedAt, "2026-12-28T05:17:00.000Z");
  }));
