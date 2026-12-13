// RepoRibbon • pure TypeScript. No DOM, external fonts, or network required.
export const layouts = ["wave", "strip", "compact"] as const;
export const modes = ["dark", "light", "auto"] as const;
export const palettes = {
  studio: ["#ff724c", "#ffc759", "#55d6b0", "#60a9ff", "#b29af3"],
  berry: ["#fd699d", "#ff9d7b", "#eece85", "#ae91ff", "#8aadea"],
  tide: ["#40d5c2", "#66e0f5", "#598df8", "#ad90f8", "#cbdaee"],
  ember: ["#ff5632", "#ff8732", "#ffa350", "#ffd16b", "#ffe8b1"],
  github: ["#3178c6", "#f1e05a", "#3572a5", "#e34c26", "#563d7c"],
} as const;
export const paletteNames = {
  studio: "Studio",
  berry: "Berry",
  tide: "Lagoon",
  ember: "Sunset",
  github: "GitHub",
};
export type Design = {
  layout: (typeof layouts)[number];
  mode: (typeof modes)[number];
  palette: keyof typeof palettes;
  forks: boolean;
  archived: boolean;
  percent: boolean;
  border: boolean;
};
export const defaults: Design = {
  layout: "wave",
  mode: "dark",
  palette: "studio",
  forks: false,
  archived: false,
  percent: true,
  border: true,
};
export const sizes = { wave: [720, 222], strip: [720, 88], compact: [495, 195] } as const;
export type Values = [string, number][];
export type Report = {
  source: string;
  kind: "profile" | "repo";
  // One group for originals, forks, archived originals and archived forks respectively.
  groups: Values[];
  scanned: number;
  updated: number;
  limited: boolean;
};
export const example: Report = {
  source: "sample-dev",
  kind: "profile",
  groups: [
    [
      ["TypeScript", 19],
      ["Python", 12],
      ["JavaScript", 9],
      ["Rust", 6],
      ["Go", 4],
    ],
    [
      ["JavaScript", 3],
      ["TypeScript", 1],
    ],
    [["Python", 1]],
    [],
  ],
  scanned: 55,
  updated: 0,
  limited: false,
};
const nativeColors: Record<string, string> = {
  TypeScript: "#3178c6",
  JavaScript: "#f1e05a",
  Python: "#3572a5",
  Rust: "#dea584",
  Ruby: "#701516",
  Go: "#00add8",
  Java: "#b07219",
  CSS: "#663399",
  HTML: "#e34c26",
  C: "#555555",
  "C++": "#f34b7d",
  "C#": "#178600",
  PHP: "#4f5d95",
  Kotlin: "#a97bff",
  Swift: "#f05138",
  Scala: "#c22d40",
  "Jupyter Notebook": "#da5b0b",
  Vue: "#41b883",
  Dart: "#00b4ab",
  Svelte: "#ff3e00",
  Lua: "#000080",
  Shell: "#89e051",
  Zig: "#ec915c",
  Dockerfile: "#384d54",
  Astro: "#ff5a03",
  PowerShell: "#012456",
  Haskell: "#5e5086",
  Elixir: "#6e4a7e",
  OCaml: "#ef7a08",
  "Objective-C": "#438eff",
  Markdown: "#6889aa",
  Other: "#919ca8",
};
const chars: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&apos;",
};
const escapeXML = (v: unknown) =>
  String(v)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/[&<>"']/g, (c) => chars[c]);
export function normalize(input: unknown): string {
  if (typeof input !== "string" || input.length > 200) return "";
  const s = input
    .trim()
    .replace(/^https?:\/\/(?:www\.)?github\.com\//i, "")
    .replace(/^@/, "")
    .replace(/\/$/, "");
  const [owner, repo, ...extra] = s.split("/");
  if (
    extra.length ||
    !/^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/.test(owner) ||
    owner.includes("--")
  )
    return "";
  if (repo !== undefined && (!/^[\w.-]{1,100}$/.test(repo) || repo === "." || repo === ".."))
    return "";
  return s;
}
export function options(input: unknown): Design {
  const o = (input && typeof input === "object" ? input : {}) as Partial<Design>;
  return {
    layout: layouts.find((k) => k === o.layout) ?? defaults.layout,
    mode: modes.find((k) => k === o.mode) ?? defaults.mode,
    palette:
      (Object.keys(palettes) as Design["palette"][]).find((k) => k === o.palette) ??
      defaults.palette,
    forks: o.forks === true,
    archived: o.archived === true,
    percent: o.percent !== false,
    border: o.border !== false,
  };
}
export function aggregate(report: Report, d: Design) {
  const map = new Map<string, number>();
  for (const [g, items] of report.groups.entries()) {
    if ((g & 1 && !d.forks) || (g & 2 && !d.archived)) continue;
    for (const [name, n] of items)
      if (n > 0 && Number.isSafeInteger(n)) map.set(name, (map.get(name) ?? 0) + n);
  }
  return [...map.entries()].sort(([a, x], [b, y]) => y - x || (a < b ? -1 : a > b ? 1 : 0));
}
// Largest remainder allocation. Rounded shares add up to the exact number of available units.
export function apportion(values: number[], units: number): number[] {
  const sum = values.reduce((a, b) => a + b, 0);
  if (!sum) return values.map(() => 0);
  const exact = values.map((n) => (n * units) / sum);
  const out = exact.map(Math.floor);
  const ranked = out.map((n, i) => [i, exact[i] - n]).sort((a, b) => b[1] - a[1]);
  const left = units - out.reduce((a, b) => a + b, 0);
  for (let j = 0; j < left; j++) out[ranked[j][0]]++;
  return out;
}
export function breakdown(report: Report, d: Design) {
  const all = aggregate(report, d);
  const max = d.layout === "compact" ? 4 : 5;
  const visible =
    all.length > max
      ? [
          ...all.slice(0, max - 1),
          ["Other", all.slice(max - 1).reduce((sum, [, n]) => sum + n, 0)] as [string, number],
        ]
      : all;
  const total = all.reduce((sum, [, n]) => sum + n, 0);
  const percentages = apportion(
    visible.map(([, n]) => n),
    100,
  );
  const colors = palettes[d.palette];
  const rows = visible.map(([name, n], i) => ({
    name,
    n,
    share: n / total,
    pct: percentages[i] === 0 ? "<1%" : percentages[i] + "%",
    color:
      d.palette === "github" && Object.hasOwn(nativeColors, name) ? nativeColors[name] : colors[i],
  }));
  return { all, rows, total };
}
function short(s: string, max: number) {
  const points = Array.from(s);
  return points.length > max ? points.slice(0, Math.max(1, max - 1)).join("") + "…" : s;
}
function fmt(n: number) {
  return Number(n.toFixed(2));
}
export function describe(report: Report, d: Design) {
  const { rows } = breakdown(report, d);
  return (
    (report.kind === "profile"
      ? "Primary languages by public repository for @"
      : "Language share by bytes for ") +
    report.source +
    (rows.length
      ? " — " + rows.map((r) => r.name + (d.percent ? " " + r.pct : "")).join(", ")
      : " — no classified languages")
  );
}
export function renderRibbon(report: Report, style: Design) {
  const d = options(style);
  const { rows, total } = breakdown(report, d);
  const compact = d.layout === "compact",
    strip = d.layout === "strip";
  const [w, h] = sizes[d.layout];
  const pad = compact ? 23 : strip ? 22 : 29;
  const inner = w - pad * 2;
  const dark = ["#141720", "#f6f7fb", "#b1b7c6", "#323745", "#292d38"];
  const light = ["#ffffff", "#151a23", "#535e6e", "#d7dce3", "#e6e9ed"];
  const theme = d.mode === "dark" ? dark : light;
  function rules(t: string[]) {
    return (
      ".base{fill:" +
      t[0] +
      ";stroke:" +
      (d.border ? t[3] : "none") +
      "}.fg{fill:" +
      t[1] +
      "}.sub{fill:" +
      t[2] +
      "}.muted{fill:" +
      t[4] +
      "}"
    );
  }
  const css =
    rules(theme) +
    (d.mode === "auto" ? "@media(prefers-color-scheme:dark){" + rules(dark) + "}" : "");
  const text = (
    x: number,
    y: number,
    s: string,
    size: number,
    cls = "fg",
    weight = 500,
    anchor = "start",
  ) =>
    `<text x="${fmt(x)}" y="${y}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" class="${cls}">${escapeXML(s)}</text>`;
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-labelledby="label"><title id="label">${escapeXML(describe(report, d))}</title><style>text{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif}${css}</style><rect class="base" x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="${strip ? 11 : 16}"/>`;
  if (!rows.length)
    return (
      svg + text(w / 2, h / 2 + 5, "No languages to display", 16, "sub", 500, "middle") + "</svg>"
    );
  if (!strip) {
    const profile = report.kind === "profile";
    const title = profile ? "@" + report.source : report.source;
    const meta = profile
      ? total + " " + (total === 1 ? "repository" : "repositories")
      : "By code bytes";
    svg += `<g transform="translate(${pad} ${compact ? 22 : 24})" fill="none" stroke="${rows[0].color}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3 1 8l5 5m10-10 5 5-5 5M13 0 9 16"/></g>`;
    svg += text(
      pad + 32,
      compact ? 36 : 39,
      short(title, compact ? 23 : 39),
      compact ? 18 : 20,
      "fg",
      650,
    );
    svg += text(w - pad, compact ? 35 : 38, meta, compact ? 14 : 15, "sub", 500, "end");
  }
  if (d.layout === "wave") {
    const N = 107,
      gap = inner / N;
    const parts = apportion(
      rows.map((r) => r.n),
      N,
    );
    let j = 0;
    rows.forEach((r, i) => {
      for (let k = 0; k < parts[i]; k++, j++) {
        const t = j / (N - 1);
        // Decorative envelope, language widths encode their proportional shares.
        const bump = (x: number, s: number) => Math.exp(-Math.pow((t - x) / s, 2));
        const amp =
          5 +
          34 * bump(0.135, 0.077) +
          13 * bump(0.245, 0.067) +
          43 * bump(0.389, 0.078) +
          21 * bump(0.512, 0.06) +
          38 * bump(0.665, 0.079) +
          40 * bump(0.849, 0.071);
        const center = 111 + 5 * Math.sin(t * 17 + 1.2) + 2 * Math.cos(t * 41);
        const width = gap * 0.673;
        svg += `<rect x="${fmt(pad + j * gap + (gap - width) / 2)}" y="${fmt(center - amp)}" width="${fmt(width)}" height="${fmt(amp * 2)}" rx="${fmt(width / 2)}" fill="${r.color}"/>`;
      }
    });
  } else {
    const y = strip ? 20 : 60,
      height = strip ? 13 : 14;
    svg += `<clipPath id="bar"><rect x="${pad}" y="${y}" width="${inner}" height="${height}" rx="${height / 2}"/></clipPath><g clip-path="url(#bar)">`;
    let x = pad;
    for (const r of rows) {
      const width = inner * r.share;
      svg += `<rect x="${fmt(x)}" y="${y}" width="${fmt(width)}" height="${height}" fill="${r.color}"/>`;
      x += width;
    }
    svg += "</g>";
  }
  if (compact) {
    rows.forEach((r, i) => {
      const x = pad + (i % 2) * (inner / 2 + 10),
        y = 116 + Math.floor(i / 2) * 43;
      svg += `<circle cx="${x + 6}" cy="${y - 5}" r="5.5" fill="${r.color}"/>`;
      svg += text(x + 21, y, short(r.name, d.percent ? 16 : 20), 16, "fg", 600);
      if (d.percent) svg += text(x + inner / 2 - 10, y, r.pct, 15, "sub", 500, "end");
    });
  } else {
    const y = strip ? 64 : 193,
      count = rows.length;
    const names = rows.map((r) => short(r.name, count === 5 ? 10 : count === 4 ? 13 : 22));
    const estimate = (s: string) =>
      Array.from(s).reduce(
        (n, c) =>
          n + (/[ilItj.]/.test(c) ? 4 : /[WM@]/.test(c) ? 13 : /[A-Z]/.test(c) ? 10.7 : 8.3),
        0,
      );
    const widths = names.map(
      (s, i) => 18 + estimate(s) + (d.percent ? 8 + estimate(rows[i].pct) + 2 : 0),
    );
    const scale = Math.min(1, (inner - 14 * (count - 1)) / widths.reduce((a, b) => a + b, 0));
    const free = inner - widths.reduce((a, b) => a + b * scale, 0);
    let x = pad;
    rows.forEach((r, i) => {
      svg += `<g transform="translate(${fmt(x)},${y}) scale(${fmt(scale)},1)"><circle cx="5" cy="-5" r="5" fill="${r.color}"/><text x="17" y="0" font-size="15" font-weight="600" class="fg">${escapeXML(names[i])}${d.percent ? `<tspan class="sub" dx="6" font-weight="500">${escapeXML(r.pct)}</tspan>` : ""}</text></g>`;
      x += widths[i] * scale + (count > 1 ? Math.min(free / (count - 1), 75) : 0);
    });
  }
  return svg + "</svg>";
}
