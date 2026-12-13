// Opt-in deployment smoke test. Only run against the public sample account.
import assert from "node:assert/strict";
const root = process.argv[2] || "https://reporibbon.pages.dev";
const source = "octocat";
const request = (route, options = {}) => fetch(root + route, { redirect: "manual", ...options });
const post = (route, data) =>
  request(route, {
    method: "POST",
    headers: { Origin: root, "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
const read = async (res) => {
  let text = await res.text();
  assert.equal(
    res.status,
    200,
    "Unexpected HTTP " + res.status + " for " + res.url + " " + text.slice(0, 140),
  );
  return JSON.parse(text);
};
const { report } = await read(await request("/api/preview?source=" + source));
assert.equal(report.source, source);
assert.ok(report.groups.flat().length);
const body = { source, design: { layout: "strip", mode: "auto" } };
const created = await read(await post("/api/ribbons", body));
assert.match(created.id, /^[a-f0-9]{24}$/);
const again = await read(await post("/api/ribbons", body));
assert.equal(created.id, again.id);
const image = await request(created.path);
assert.equal(image.status, 200);
assert.match(image.headers.get("Content-Type"), /^image\/svg\+xml/);
const svg = await image.text();
assert.match(svg, /<svg /);
assert.ok(svg.includes(source));
const head = await request(created.path, { method: "HEAD" });
assert.equal(head.status, 200);
assert.equal(await head.text(), "");
const tag = image.headers.get("ETag").replace(/^W\//, "");
for (const match of [tag, "W/" + tag, '"older", W/' + tag, "*"]) {
  assert.equal(
    (await request(created.path, { headers: { "If-None-Match": match } })).status,
    304,
  );
}
const check = await read(await post("/api/check", { id: created.id }));
assert.equal(typeof check.found, "boolean");
console.log(
  JSON.stringify({
    root,
    source,
    card: root + created.path,
    svgBytes: svg.length,
    installed: check.found,
    internal: true,
  }),
);
