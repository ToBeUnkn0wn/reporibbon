import test from "node:test";
import assert from "node:assert/strict";
import {
  aggregate,
  apportion,
  breakdown,
  defaults,
  example,
  layouts,
  modes,
  normalize,
  options,
  palettes,
  renderRibbon,
  sizes,
} from "../lib/ribbon.ts";
import { fetchReport, installed, parseReport, readmePath } from "../lib/github.ts";

test("accepts usernames, GitHub URLs, organizations, and repository names", () => {
  assert.equal(normalize("  @one-two  "), "one-two");
  assert.equal(normalize("https://github.com/user/repo.name/"), "user/repo.name");
  assert.equal(normalize("owner/.github"), "owner/.github");
  for (const name of [
    "",
    null,
    [],
    {},
    "hello world",
    "@-",
    "/",
    "a/b/c",
    "name/..",
    "name?token",
    "a--a",
    "a".repeat(40),
    "a/@user",
    "abc/a%2Fb",
  ])
    assert.equal(normalize(name), "");
});
test("invalid or missing options fall back predictably", () => {
  assert.deepEqual(options({ mode: "oops", layout: null, palette: "invalid", forks: 1 }), defaults);
  assert.deepEqual(options(null), defaults);
  assert.equal(options({ border: false }).border, false);
});
test("keeps fork and archive filtering independent and skips unclassified projects", () => {
  const report = parseReport("alice", [
    { language: "Rust" },
    { language: "C", fork: true },
    { language: "HTML", archived: true },
    { language: "Perl", fork: true, archived: true },
    { language: null },
    { private: true, language: "PHP" },
  ]);
  assert.deepEqual(aggregate(report, defaults), [["Rust", 1]]);
  assert.equal(breakdown(report, { ...defaults, forks: true }).total, 2);
  assert.equal(breakdown(report, { ...defaults, archived: true }).total, 2);
  assert.equal(breakdown(report, { ...defaults, forks: true, archived: true }).total, 4);
});
test("repo mode sums bytes, keeps totals, and collects the tail under Other", () => {
  const r = parseReport("a/b", { TS: 420, JS: 290, Rust: 200, C: 50, Go: 30, HTML: 10 });
  const { rows, total } = breakdown(r, defaults);
  assert.equal(total, 1000);
  assert.equal(rows[0].pct, "42%");
  assert.deepEqual([rows.at(-1).name, rows.at(-1).n], ["Other", 40]);
  assert.equal(breakdown(r, { ...defaults, layout: "compact" }).rows.length, 4);
});
test("rounding preserves integer totals for mixed language counts", () => {
  for (let k = 1; k <= 100; k++)
    for (const n of [100, 107]) {
      const values = [k, k * 77, 1, 3, 20];
      const shares = apportion(values, n);
      assert.equal(
        shares.reduce((a, b) => a + b),
        n,
      );
      assert.ok(shares.every(Number.isInteger));
    }
  assert.deepEqual(apportion([0, 0], 100), [0, 0]);
});
test("each theme, palette and layout produces a deterministic standalone fixed-size image", () => {
  for (const mode of modes)
    for (const layout of layouts)
      for (const palette of Object.keys(palettes))
        for (const percent of [true, false]) {
          const opts = { ...defaults, mode, layout, palette, percent };
          const svg = renderRibbon(example, opts);
          const [w, h] = sizes[layout];
          assert.ok(svg.includes('width="' + w + '" height="' + h + '"'));
          assert.ok(svg.includes('viewBox="0 0 ' + w + " " + h + '"'));
          assert.equal(svg, renderRibbon(example, opts));
          assert.doesNotMatch(svg, /NaN|Infinity|undefined|<script|<foreignObject|href=/);
          assert.equal(svg.includes("prefers-color-scheme"), mode === "auto");
          assert.equal(svg.includes("%"), percent);
          const empty = renderRibbon(parseReport("example", []), opts);
          assert.match(empty, /No languages/);
          assert.ok(empty.includes('width="' + w + '" height="' + h + '"'));
        }
});
test("language names with XML metacharacters render as text", () => {
  const svg = renderRibbon(parseReport("a/b", { "A&B": 3, "<abc>": 1 }), defaults);
  assert.match(svg, /A&amp;B/);
  assert.match(svg, /&lt;abc&gt;/);
  assert.doesNotMatch(svg, /<abc>/);
});
test("installation requires an image reference outside a code example or HTML comment", () => {
  const link = "https://example.org/r/abcdef.svg";
  const image = "![hello](" + link + ")";
  assert.ok(installed("## Demo\n" + image, link));
  assert.ok(installed('<img alt="hi" src="' + link + '" width="495">', link));
  assert.ok(installed("[![](" + link + ")](https://github.com/)", link));
  for (const body of [
    link,
    "[one](" + link + ")",
    "`" + image + "`",
    "```md\n" + image + "\n```",
    "<!--" + image + "-->",
    image.replace("abcdef", "1234"),
  ])
    assert.equal(installed(body, link), false);
  assert.equal(readmePath("octocat"), "octocat/octocat");
  assert.equal(readmePath("owner/repo"), "owner/repo");
});
test("maps normal GitHub statuses to actionable errors", async () => {
  for (const [status, want] of [
    [404, 404],
    [403, 429],
    [429, 429],
    [500, 502],
  ]) {
    await assert.rejects(() => fetchReport("person", async () => new Response("{}", { status })), {
      status: want,
    });
  }
  const payload = await fetchReport("tester", async (url) => {
    assert.match(url, /\/users\/tester\/repos\?type=owner&sort=pushed&direction=desc&per_page=100/);
    return Response.json([{ owner: { login: "Tester" }, language: "Scala" }], {
      headers: { Link: '<https://api.github.com/>; rel="next"' },
    });
  });
  assert.equal(payload.limited, true);
  assert.equal(payload.source, "Tester");
});
