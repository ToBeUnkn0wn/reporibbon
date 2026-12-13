import type { Report, Values } from "./ribbon";

export class PublicError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}
export function parseReport(
  source: string,
  payload: unknown,
  limited = false,
  now = Date.now(),
): Report {
  if (source.includes("/")) {
    if (!payload || typeof payload !== "object" || Array.isArray(payload))
      throw new PublicError("GitHub returned incomplete repository data. Try again shortly.", 502);
    const pairs = Object.entries(payload).filter(
      ([k, v]) => k.length > 0 && k.length < 100 && Number.isSafeInteger(v) && v > 0,
    ) as Values;
    return { source, kind: "repo", groups: [pairs], scanned: 1, updated: now, limited: false };
  }
  if (!Array.isArray(payload))
    throw new PublicError("GitHub returned incomplete profile data. Try again shortly.", 502);
  const groups = Array.from({ length: 4 }, () => new Map<string, number>());
  for (const repo of payload.slice(0, 100)) {
    if (
      typeof repo?.language !== "string" ||
      !repo.language ||
      repo.language.length >= 100 ||
      repo.private
    )
      continue;
    const bucket = groups[Number(Boolean(repo.fork)) + 2 * Number(Boolean(repo.archived))];
    bucket.set(repo.language, (bucket.get(repo.language) ?? 0) + 1);
  }
  const login = payload[0]?.owner?.login;
  if (typeof login === "string" && login.toLowerCase() === source.toLowerCase()) source = login;
  return {
    source,
    kind: "profile",
    groups: groups.map((m) => [...m]),
    scanned: Math.min(100, payload.length),
    updated: now,
    limited,
  };
}
export async function fetchReport(source: string, request = globalThis.fetch.bind(globalThis)) {
  const url = source.includes("/")
    ? `https://api.github.com/repos/${source}/languages`
    : `https://api.github.com/users/${source}/repos?type=owner&sort=pushed&direction=desc&per_page=100`;
  let response: Response;
  try {
    response = await request(url, {
      headers: { "User-Agent": "RepoRibbon-Card/1.0", Accept: "application/vnd.github+json" },
      redirect: "manual",
      signal: AbortSignal.timeout(9000),
    });
  } catch (error) {
    console.warn("GitHub lookup failed", error instanceof Error ? error.message : "network");
    throw new PublicError("We couldn’t reach GitHub. Check the name and try again shortly.", 503);
  }
  if (response.status === 404)
    throw new PublicError(
      "No public match on GitHub. Check the spelling or try owner/repository.",
      404,
    );
  if (response.status === 403 || response.status === 429)
    throw new PublicError("GitHub is limiting new lookups. Try again in about an hour.", 429);
  if (!response.ok)
    throw new PublicError("GitHub couldn’t load this source. Please try again shortly.", 502);
  const payload: unknown = await response.json();
  return parseReport(
    source,
    payload,
    Boolean(response.headers.get("Link")?.includes('rel="next"')),
  );
}
export function readmePath(source: string) {
  const [owner, repo] = source.split("/");
  return owner + "/" + (repo || owner);
}
export function installed(markdown: string, link: string) {
  // A code example alone is not evidence of installation.
  const body = markdown
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/(?:^|\n)(?:```|~~~)[^\n]*\n[\s\S]*?\n(?:```|~~~)/g, "")
    .replace(/`[^`\n]*`/g, "");
  const escaped = link.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(
    "(?:!\\[[^\\]\\n]*\\]\\(\\s*<?" +
      escaped +
      '(?:>|\\s|\\))|<(?:img|source)\\b[^>]*?\\s(?:src|srcset)\\s*=\\s*["\\x27]' +
      escaped +
      '["\\x27])',
    "i",
  ).test(body);
}
