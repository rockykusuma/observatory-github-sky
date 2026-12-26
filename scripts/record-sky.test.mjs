import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { recordSky } from "./record-sky.mjs";
import { parseTrending } from "./trending.mjs";

// Two rows saved from the real page on 2026-12-26, with icons removed.
const page = await readFile(new URL("./fixtures/trending.html", import.meta.url), "utf8");

const fakeFetch = (overrides = {}) => async (url) => {
  for (const [part, respond] of Object.entries(overrides)) if (url.includes(part)) return respond();
  return url.startsWith("https://api.github.com/")
    ? Response.json({ created_at: "2026-01-01T00:00:00Z" })
    : new Response(page);
};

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
    const at = (iso) => recordSky(dir, { fetch: fakeFetch(), now: new Date(iso) });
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
    await assert.rejects(recordSky(dir, { fetch, retryMs: 0 }), /weekly trending/);
    assert.deepEqual(await readdir(dir), []);
  }));

test("keeps the night when a birth date lookup fails", () =>
  withDir(async (dir, json) => {
    const fetch = fakeFetch({ "api.github.com": () => new Response("", { status: 403 }) });
    await recordSky(dir, { fetch, now: new Date("2026-12-26T22:43:00Z") });
    assert.equal((await json("days/2026-12-26.json")).daily[0].createdAt, null);
  }));
