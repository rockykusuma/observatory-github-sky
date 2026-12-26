import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { GET } from "../api/sky.js";

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

const item = (id, name, stars) => ({ id, name, full_name: `ada/${name}`, stargazers_count: stars });
const github = (body, status = 200) => { globalThis.fetch = async () => Response.json(body, { status }); };
const get = (view, user) => GET(new Request(`https://sky.test/api/sky?view=${view}&user=${encodeURIComponent(user)}`));
const cdnSeconds = (res) => +res.headers.get("cache-control").match(/s-maxage=(\d+)/)[1];

test("draws a badge with the account's starred repos", async () => {
  github({ items: [item(1, "engine", 1500), item(2, "notes", 20), item(3, "empty", 0)] });
  const res = await get("badge", "ada");
  const svg = await res.text();
  assert.equal(res.headers.get("content-type"), "image/svg+xml; charset=utf-8");
  assert.match(svg, />engine</);
  assert.match(svg, />1\.5k combined light</);
  assert.doesNotMatch(svg, />empty</);
  assert.equal(cdnSeconds(res), 86400);
});

test("draws the preview card as a 1200 × 630 PNG", async () => {
  github({ items: [item(1, "engine", 1500)] });
  const png = Buffer.from(await (await get("card", "ada")).arrayBuffer());
  assert.equal(png.toString("latin1", 1, 4), "PNG");
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
});

test("the page carries preview tags and sends people to the app", async () => {
  const html = await (await get("page", "ada")).text();
  assert.match(html, /og:image" content="https:\/\/sky\.test\/sky\/ada\/card\.png"/);
  assert.match(html, /location\.replace\("\/\?observer=ada"\)/);
});

test("rejects anything that isn't a username", async () => {
  for (const user of ['"><script>', "a/b", "-ada", "", "a".repeat(40)]) {
    assert.equal((await get("page", user)).status, 404, user);
  }
});

test("still returns a picture, cached briefly, when GitHub refuses", async (t) => {
  t.mock.method(console, "error", () => {});
  github({}, 403);
  const res = await get("badge", "ada");
  assert.equal(res.status, 200);
  assert.match(await res.text(), /clouds tonight/);
  assert.equal(cdnSeconds(res), 60);
});

test("says so when there is no such account", async () => {
  github({}, 422);
  const res = await get("badge", "ada");
  assert.equal(res.status, 404);
  assert.match(await res.text(), /no observer by that name/);
});
