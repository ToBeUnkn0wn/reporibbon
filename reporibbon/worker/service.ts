import { breakdown, normalize, options, renderRibbon, type Report } from "../lib/ribbon.ts";
import { fetchReport, installed, PublicError, readmePath } from "../lib/github.ts";

type Row = {
  source: string;
  settings: string;
  id: string;
  last_served_at: string | null;
  installed_at: string | null;
};
type Snapshot = { payload: string; updated: number; retry_after: number };
const HOUR = 3600000;
const headers = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
};
const json = (value: unknown, status = 200) => Response.json(value, { status, headers });
const miss = () =>
  new PublicError(
    "We couldn’t find this ribbon. Make a new one from a public GitHub profile or repository.",
    404,
  );
async function digest(value: string) {
  const bytes = new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)),
  );
  return Array.from(bytes.slice(0, 12), (c) => c.toString(16).padStart(2, "0")).join("");
}
async function reserve(db: D1Database, scope: string, limit: number, period: number) {
  const now = Date.now();
  const bucket = scope + ":" + Math.floor(now / period);
  const count = await db
    .prepare(
      "INSERT INTO quotas (bucket, expires, hits) VALUES(?,?,1) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 RETURNING hits",
    )
    .bind(bucket, now + period)
    .first<number>("hits");
  if (!count || count > limit)
    throw new PublicError("Too many requests. Please try again later.", 429);
  if (count === 1)
    await db.batch([
      db.prepare("DELETE FROM quotas WHERE expires < ?").bind(now),
      db
        .prepare(
          "DELETE FROM snapshots WHERE source IN (SELECT source FROM snapshots WHERE updated < ? LIMIT 20)",
        )
        .bind(now - 7 * 24 * HOUR),
    ]);
}
async function loadReport(db: D1Database, source: string) {
  const key = source.toLowerCase(),
    now = Date.now();
  const row = await db
    .prepare("SELECT payload, updated, retry_after FROM snapshots WHERE source=?")
    .bind(key)
    .first<Snapshot>();
  const cached: Report | null =
    row && row.updated > now - 7 * 24 * HOUR ? JSON.parse(row.payload) : null;
  if (cached && row && (row.updated > now - 12 * HOUR || row.retry_after > now)) return cached;
  try {
    await reserve(db, "github", 55, HOUR);
    const report = await fetchReport(source);
    await db
      .prepare(
        "INSERT INTO snapshots (source,payload,updated,retry_after) VALUES (?,?,?,0) ON CONFLICT(source) DO UPDATE SET updated=excluded.updated,payload=excluded.payload,retry_after=0",
      )
      .bind(key, JSON.stringify(report), now)
      .run();
    return report;
  } catch (error) {
    if (error instanceof PublicError && error.status === 404) {
      if (row) await db.prepare("DELETE FROM snapshots WHERE source=?").bind(key).run();
      throw error;
    }
    if (!cached) throw error;
    await db
      .prepare("UPDATE snapshots SET retry_after=? WHERE source=?")
      .bind(now + 20 * 60000, key)
      .run();
    return cached;
  }
}
async function getRibbon(db: D1Database, id: string) {
  if (!/^[0-9a-f]{24}$/.test(id)) throw miss();
  const row = await db
    .prepare("SELECT id,source,settings,last_served_at,installed_at FROM ribbons WHERE id=?")
    .bind(id)
    .first<Row>();
  if (!row) throw miss();
  return row;
}
async function bodyFor(req: Request, url: URL) {
  if (
    req.headers.get("Origin") !== url.origin ||
    !req.headers.get("Content-Type")?.startsWith("application/json")
  )
    throw new PublicError("Please use the editor to make a ribbon.", 403);
  if (Number(req.headers.get("Content-Length")) > 1500)
    throw new PublicError("Request too large.", 413);
  const raw = await req.text();
  if (raw.length > 1500) throw new PublicError("Request too large.", 413);
  try {
    const data = JSON.parse(raw);
    if (data && typeof data === "object" && !Array.isArray(data)) return data;
  } catch {}
  throw new PublicError("Check the request format.");
}
export async function checkFile(db: D1Database, row: Row, origin: string) {
  const path = readmePath(row.source);
  const expected = origin + "/r/" + row.id + ".svg";
  const response = await fetch("https://raw.githubusercontent.com/" + path + "/HEAD/README.md", {
    redirect: "manual",
    signal: AbortSignal.timeout(7500),
    headers: { "User-Agent": "RepoRibbon-Check/1.0" },
  });
  if (response.status === 404) return false;
  if (!response.ok || Number(response.headers.get("Content-Length")) > 1000000)
    throw new PublicError("Couldn’t check this README. You can still use the image link.", 502);
  const content = await response.text();
  const found = content.length <= 1000000 && installed(content, expected);
  if (found && !row.installed_at)
    await db
      .prepare(
        "UPDATE ribbons SET installed_at=CURRENT_TIMESTAMP WHERE id=? AND installed_at IS NULL",
      )
      .bind(row.id)
      .run();
  return found;
}
export async function route(
  req: Request,
  db: D1Database,
  wait: (promise: Promise<unknown>) => void,
) {
  const url = new URL(req.url);
  const p = url.pathname;
  try {
    if (p === "/api/preview" && req.method === "GET") {
      const source = normalize(url.searchParams.get("source"));
      if (!source) throw new PublicError("Use a GitHub username or owner/repository.");
      const report = await loadReport(db, source);
      return json({ report });
    }
    if (p === "/api/ribbons" && req.method === "POST") {
      const body = await bodyFor(req, url);
      const source = normalize(body.source);
      if (!source) throw new PublicError("Provide a public GitHub source.");
      const report = await loadReport(db, source);
      const design = options(body.design);
      if (report.kind === "repo") {
        design.forks = false;
        design.archived = false;
      }
      if (!breakdown(report, design).total)
        throw new PublicError("No languages match these filters.");
      const settings = JSON.stringify(design);
      const id = await digest("v1:" + source.toLowerCase() + ":" + settings);
      await reserve(db, "ribbons", 80, 60000);
      await db
        .prepare(
          "INSERT INTO ribbons (id,source,settings) VALUES(?,?,?) ON CONFLICT(id) DO NOTHING",
        )
        .bind(id, report.source, settings)
        .run();
      return json({ id, path: "/r/" + id + ".svg" });
    }
    if (p === "/api/check" && req.method === "POST") {
      const body = await bodyFor(req, url);
      const row = await getRibbon(db, String(body.id));
      await reserve(db, "readme", 24, 60000);
      return json({ found: await checkFile(db, row, url.origin) });
    }
    const match = /^\/r\/([a-f0-9]{24})\.svg$/.exec(p);
    if (match && (req.method === "GET" || req.method === "HEAD")) {
      const row = await getRibbon(db, match[1]);
      const report = await loadReport(db, row.source);
      const svg = renderRibbon(report, options(JSON.parse(row.settings)));
      const tag = '"' + (await digest(svg)) + '"';
      const wasServed = Date.parse((row.last_served_at || "").replace(" ", "T") + "Z") || 0;
      if (req.method === "GET" && Date.now() - wasServed > HOUR) {
        wait(
          db
            .prepare("UPDATE ribbons SET last_served_at=CURRENT_TIMESTAMP WHERE id=?")
            .bind(row.id)
            .run()
            .catch(() => {}),
        );
      }
      const h = {
        ...headers,
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": "public, max-age=3600, stale-while-revalidate=300",
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
        "Access-Control-Allow-Origin": "*",
        ETag: tag,
      };
      // An edge proxy may weaken an entity tag when it compresses an SVG.
      const validators = (req.headers.get("If-None-Match") ?? "")
        .split(",")
        .map((entry) => entry.trim().replace(/^W\//, ""));
      if (validators.includes("*") || validators.includes(tag))
        return new Response(null, { status: 304, headers: h });
      return new Response(req.method === "HEAD" ? null : svg, { headers: h });
    }
    throw miss();
  } catch (error) {
    if (error instanceof PublicError) return json({ error: error.message }, error.status);
    return json(
      { error: "This request couldn’t be completed. Please try again in a moment." },
      503,
    );
  }
}
