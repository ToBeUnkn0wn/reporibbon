"use client";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  AtSign,
  Check,
  ChevronDown,
  CircleCheck,
  Code2,
  Copy,
  Download,
  Expand,
  Info,
  Link2,
  LoaderCircle,
  Monitor,
  Moon,
  RotateCcw,
  SlidersHorizontal,
  Sun,
  X,
} from "lucide-react";
import {
  breakdown,
  defaults,
  describe,
  example,
  layouts,
  modes,
  normalize,
  options,
  paletteNames,
  palettes,
  renderRibbon,
  sizes,
  type Design,
  type Report,
} from "../lib/ribbon";
import { readmePath } from "../lib/github";

const sampleLinks = ["octocat", "microsoft/vscode"];
const layoutNames = { wave: "Wave", strip: "Strip", compact: "Compact" };
const themeIcons = { dark: Moon, light: Sun, auto: Monitor };
const themeNames = { dark: "Dark", light: "Light", auto: "Auto" };
const formats = ["Markdown", "HTML", "Image URL"] as const;
type Ribbon = { id: string; url: string };
type DialogKind = "zoom" | "data" | "embed";
function LayoutGlyph({ layout }: { layout: Design["layout"] }) {
  if (layout === "wave")
    return (
      <svg aria-hidden="true" viewBox="0 0 54 24" fill="none">
        {[5, 10, 17, 13, 6, 10, 20, 17, 8, 6, 12, 16, 9, 5].map((h, i) => (
          <rect
            x={i * 3.85 + 1}
            y={12 - h / 2}
            width="2.5"
            height={h}
            rx="1.25"
            fill="currentColor"
            key={i}
          />
        ))}
      </svg>
    );
  if (layout === "strip")
    return (
      <svg aria-hidden="true" viewBox="0 0 54 24" fill="currentColor">
        <rect y="7" width="22" height="5" rx="1" />
        <rect x="24" y="7" width="15" height="5" rx="1" />
        <rect x="41" y="7" width="13" height="5" rx="1" />
        {[0, 14, 28, 42].map((x) => (
          <rect key={x} x={x} y="15" width="12" height="2" rx="1" opacity=".6" />
        ))}
      </svg>
    );
  return (
    <svg aria-hidden="true" viewBox="0 0 54 24" fill="currentColor">
      <rect x="8" y="3" width="38" height="5" rx="1.5" />
      {[11, 17].map((y) => (
        <g key={y}>
          <circle cx="10" cy={y + 1.3} r="1.6" />
          <rect x="14" y={y} width="10" height="2.5" rx="1.25" opacity=".7" />
          <circle cx="31" cy={y + 1.3} r="1.6" />
          <rect x="35" y={y} width="10" height="2.5" rx="1.25" opacity=".7" />
        </g>
      ))}
    </svg>
  );
}
function Toggle({ label, active, change }: { label: string; active: boolean; change: () => void }) {
  return (
    <button
      className="toggle-line"
      type="button"
      role="switch"
      aria-checked={active}
      onClick={change}
    >
      {label}
      <span className="switch" aria-hidden="true">
        <i />
      </span>
    </button>
  );
}
async function api<T>(path: string, data?: object, signal?: AbortSignal): Promise<T> {
  const response = await fetch(path, {
    signal,
    cache: "no-store",
    ...(data
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        }
      : {}),
  });
  const parsed = (await response.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!response.ok || !parsed)
    throw new Error(parsed?.error || "Couldn’t load that just now. Please try again.");
  return parsed;
}
function message(e: unknown) {
  return e instanceof Error && e.name !== "TypeError"
    ? e.message
    : "The service is unavailable. Check your connection and try again.";
}
export default function Editor() {
  const [entry, setEntry] = useState("");
  const [report, setReport] = useState<Report>(example);
  const [design, setDesign] = useState(defaults);
  const [busy, setBusy] = useState<"" | "load" | "create">("");
  const [error, setError] = useState("");
  const [publishError, setPublishError] = useState("");
  const [ribbon, setRibbon] = useState<Ribbon | null>(null);
  const [kind, setKind] = useState<DialogKind>("embed");
  const [format, setFormat] = useState<(typeof formats)[number]>("Markdown");
  const [copyState, setCopyState] = useState("");
  const [verify, setVerify] = useState("");
  const [more, setMore] = useState(false);
  const [origin, setOrigin] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const snippet = useRef<HTMLTextAreaElement>(null);
  const task = useRef<AbortController | null>(null);
  const demo = report.updated === 0;
  const data = useMemo(() => breakdown(report, design), [report, design]);
  const svg = useMemo(() => renderRibbon(report, design), [report, design]);
  const uri = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  const [width, height] = sizes[design.layout];
  const label =
    report.kind === "profile"
      ? "Primary languages of @" + report.source
      : "Languages in " + report.source;
  const snippets = {
    Markdown: `![${label}](${ribbon?.url})`,
    HTML: `<img src="${ribbon?.url}" alt="${label}" width="${width}" />`,
    "Image URL": ribbon?.url || "",
  };
  const dirty = normalize(entry).toLowerCase() !== report.source.toLowerCase();
  const changed = demo || dirty;
  const hasData = data.total > 0;
  const profile = report.kind === "profile";
  const newDesign = (part: Partial<Design>) => {
    setDesign((d) => ({ ...d, ...part }));
    setRibbon(null);
    setPublishError("");
    setVerify("");
  };
  async function load(source: string, start?: Design, userAction = true) {
    const name = normalize(source);
    if (!name) {
      setError("Enter a username or owner/repository.");
      input.current?.focus();
      return;
    }
    task.current?.abort();
    const controller = new AbortController();
    task.current = controller;
    setEntry(name);
    setError("");
    setPublishError("");
    setBusy("load");
    try {
      const { report: result } = await api<{ report: Report }>(
        "/api/preview?source=" + encodeURIComponent(name),
        undefined,
        controller.signal,
      );
      if (controller.signal.aborted) return;
      setReport(result);
      setEntry(result.source);
      setRibbon(null);
      setVerify("");
      const style = start || design;
      if (start) setDesign(start);
      if (result.kind === "profile" && !breakdown(result, style).total) setMore(true);
      if (userAction && window.matchMedia("(max-width: 820px)").matches) {
        requestAnimationFrame(() =>
          stage.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }),
        );
      }
    } catch (e) {
      if (!controller.signal.aborted) setError(message(e));
    } finally {
      if (!controller.signal.aborted) setBusy("");
    }
  }
  useEffect(() => {
    setOrigin(window.location.origin);
    const params = new URLSearchParams(window.location.search);
    const style = options({
      layout: params.get("layout"),
      palette: params.get("palette"),
      mode: params.get("mode"),
      percent: params.get("percent") !== "0",
      border: params.get("border") !== "0",
      forks: params.get("forks") === "1",
      archived: params.get("archived") === "1",
    });
    setDesign(style);
    const initial = params.get("source");
    if (initial) void load(initial, style, false);
    return () => task.current?.abort();
  }, []);
  function open(which: DialogKind) {
    setKind(which);
    setCopyState("");
    if (!dialog.current?.open) dialog.current?.showModal();
  }
  async function create() {
    if (demo && !entry.trim()) {
      input.current?.focus();
      return;
    }
    if (changed) {
      void load(entry);
      return;
    }
    if (ribbon) {
      open("embed");
      return;
    }
    if (!hasData) return;
    setBusy("create");
    setPublishError("");
    try {
      const item = await api<{ id: string; path: string }>("/api/ribbons", {
        source: report.source,
        design,
      });
      setRibbon({ id: item.id, url: origin + item.path });
      setFormat("Markdown");
      setVerify("");
      open("embed");
    } catch (e) {
      setPublishError(message(e));
    } finally {
      setBusy("");
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(snippets[format]);
      setCopyState("Copied");
    } catch {
      snippet.current?.focus();
      snippet.current?.select();
      setCopyState("Select and copy the text above.");
    }
  }
  async function check() {
    if (!ribbon) return;
    setVerify("Checking…");
    try {
      const { found } = await api<{ found: boolean }>("/api/check", { id: ribbon.id });
      setVerify(
        found
          ? "Installed in your README."
          : "We haven’t found that image in README.md yet. After committing, allow a few minutes and try again.",
      );
    } catch (e) {
      setVerify(message(e));
    }
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    void load(entry);
  }
  function update(value: string) {
    if (busy === "load") {
      task.current?.abort();
      setBusy("");
    }
    setEntry(value);
    setError("");
    setPublishError("");
  }
  const subtitle = profile
    ? `${data.total} classified ${data.total === 1 ? "repository" : "repositories"}${report.limited ? " in latest 100" : ""}`
    : "By code bytes";
  return (
    <section aria-label="Ribbon editor" id="editor">
      <div className="editor">
        <div className="settings">
          <form onSubmit={submit}>
            <div className="line">
              <label className="label" htmlFor="source">
                GitHub source
              </label>
              <button
                type="button"
                className="reset"
                disabled={!!busy}
                onClick={() => {
                  newDesign(defaults);
                  setMore(false);
                  setError("");
                }}
                title="Reset design"
              >
                <RotateCcw size={14} /> Reset
              </button>
            </div>
            <div className={"input-wrap" + (error ? " invalid" : "")}>
              <AtSign size={18} aria-hidden="true" />
              <input
                id="source"
                ref={input}
                autoCapitalize="none"
                autoComplete="off"
                spellCheck={false}
                value={entry}
                placeholder="username or owner/repo"
                maxLength={200}
                disabled={busy === "create"}
                onChange={(e) => update(e.target.value)}
                aria-describedby="source-help"
                aria-invalid={!!error}
              />
              <button
                className="load"
                type="submit"
                disabled={!!busy}
                aria-label="Load GitHub source"
              >
                {busy === "load" ? <LoaderCircle size={17} className="spin" /> : "Load"}
              </button>
            </div>
            <div className={"hint" + (error ? " error" : "")} id="source-help" aria-live="polite">
              {error ||
                (demo ? (
                  <>
                    Try{" "}
                    {sampleLinks.map((name) => (
                      <button key={name} type="button" disabled={!!busy} onClick={() => load(name)}>
                        {name}
                      </button>
                    ))}
                  </>
                ) : (
                  <>
                    Loaded <b>{report.source}</b>
                  </>
                ))}
            </div>
          </form>
          <fieldset className="choices" disabled={busy === "create"}>
            <legend>Layout</legend>
            <div className="layouts">
              {layouts.map((l) => (
                <button
                  type="button"
                  key={l}
                  aria-pressed={design.layout === l}
                  onClick={() => newDesign({ layout: l })}
                >
                  <LayoutGlyph layout={l} />
                  {layoutNames[l]}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset className="choices" disabled={busy === "create"}>
            <legend>
              Palette <span>{paletteNames[design.palette]}</span>
            </legend>
            <div className="palettes">
              {(Object.keys(palettes) as Design["palette"][]).map((p) => (
                <button
                  key={p}
                  title={paletteNames[p]}
                  aria-label={paletteNames[p] + " palette"}
                  type="button"
                  aria-pressed={design.palette === p}
                  onClick={() => newDesign({ palette: p })}
                >
                  <span>
                    {palettes[p].map((c) => (
                      <i key={c} style={{ background: c }} />
                    ))}
                  </span>
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset className="choices" disabled={busy === "create"}>
            <legend>Theme</legend>
            <div className="modes">
              {modes.map((mode) => {
                const Icon = themeIcons[mode];
                return (
                  <button
                    type="button"
                    key={mode}
                    aria-pressed={mode === design.mode}
                    onClick={() => newDesign({ mode })}
                  >
                    <Icon size={16} />
                    {themeNames[mode]}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <div className="more">
            <button
              className="more-btn"
              aria-expanded={more}
              type="button"
              onClick={() => setMore(!more)}
            >
              <SlidersHorizontal size={16} />
              More options
              <ChevronDown className="chevron" size={17} />
            </button>
            {more && (
              <fieldset disabled={busy === "create"} className="toggles">
                <Toggle
                  label="Percentages"
                  active={design.percent}
                  change={() => newDesign({ percent: !design.percent })}
                />
                <Toggle
                  label="Card border"
                  active={design.border}
                  change={() => newDesign({ border: !design.border })}
                />
                {profile && (
                  <>
                    <Toggle
                      label="Include forks"
                      active={design.forks}
                      change={() => newDesign({ forks: !design.forks })}
                    />
                    <Toggle
                      label="Include archived"
                      active={design.archived}
                      change={() => newDesign({ archived: !design.archived })}
                    />
                  </>
                )}
              </fieldset>
            )}
          </div>
        </div>
        <div className="output">
          <div className="stage" ref={stage}>
            <div className="stage-label">
              <span>{demo ? "Example" : "Preview"}</span>
              {!demo && <b>{report.source}</b>}
            </div>
            <button
              className="enlarge"
              title="View full size"
              aria-label="View full size"
              type="button"
              onClick={() => open("zoom")}
              disabled={!hasData}
            >
              <Expand size={17} />
            </button>
            {hasData ? (
              <div key={design.layout} className="card-view" style={{ maxWidth: width }}>
                <img width={width} height={height} alt={describe(report, design)} src={uri} />
              </div>
            ) : (
              <div className="no-data">
                <Info />
                <h3>No languages to show</h3>
                <p>
                  {profile
                    ? "Try including forks and archived repositories under More options, or load another source."
                    : "GitHub doesn’t list code languages for this repository. Try another repository."}
                </p>
              </div>
            )}
            <div className="stage-bottom">
              <button type="button" className="data-link" onClick={() => open("data")}>
                <Info size={15} />
                {demo ? "Sample data" : subtitle}
              </button>
              <span>
                {width} × {height} px
              </span>
            </div>
          </div>
          <div className="actions">
            <div className="action-buttons">
              <button
                className="main-btn"
                type="button"
                disabled={!!busy || (!changed && !hasData)}
                onClick={create}
              >
                {busy ? (
                  <LoaderCircle className="spin" size={18} />
                ) : changed ? (
                  <Code2 size={19} />
                ) : (
                  <Link2 size={19} />
                )}
                {busy
                  ? busy === "load"
                    ? "Loading…"
                    : "Creating…"
                  : changed
                    ? entry
                      ? "Preview source"
                      : "Make my ribbon"
                    : ribbon
                      ? "Get embed code"
                      : "Create live link"}
              </button>
              {hasData && (!dirty || demo) && (
                <a
                  className="secondary-btn"
                  href={uri}
                  download={`reporibbon-${report.source.replace("/", "-")}-${design.layout}.svg`}
                >
                  <Download size={17} />
                  Download SVG
                </a>
              )}
            </div>
            <p className={publishError ? "error" : ""} aria-live="polite">
              {publishError ||
                (demo
                  ? "Free to use. No sign-in or access token needed."
                  : dirty
                    ? "Load the new source to update the preview."
                    : ribbon
                      ? "Your link is ready. Paste the embed code into your README."
                      : "A live link saves this public source and design. A download stays static.")}
            </p>
          </div>
        </div>
      </div>
      <dialog
        ref={dialog}
        className={"modal " + kind}
        aria-labelledby="modal-title"
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current?.close();
        }}
      >
        <div className="modal-content">
          <div className="modal-head">
            <h2 id="modal-title">
              {kind === "zoom"
                ? "Full preview"
                : kind === "data"
                  ? "Language breakdown"
                  : "Your live ribbon"}
            </h2>
            <button
              aria-label="Close"
              type="button"
              className="close"
              onClick={() => dialog.current?.close()}
            >
              <X size={21} />
            </button>
          </div>
          {kind === "zoom" && (
            <div className="zoom-scroll">
              <img
                alt={describe(report, design)}
                src={uri}
                width={width}
                height={height}
                style={{ width }}
              />
            </div>
          )}
          {kind === "data" && (
            <>
              <p>
                {demo
                  ? "Illustrative example with invented data."
                  : profile
                    ? `${report.scanned} public repositories checked. ${subtitle}.`
                    : report.source + " · GitHub language counts in bytes."}
                {profile
                  ? " Each included repository counts once, under its primary language."
                  : ""}
              </p>
              <div className="breakdown">
                {data.all.map(([name, n]) => (
                  <div className="data-row" key={name}>
                    <strong>{name}</strong>
                    <span>
                      {n.toLocaleString("en-US")} {profile ? (n === 1 ? "repo" : "repos") : "bytes"}
                    </span>
                    <b>{((100 * n) / data.total).toFixed(1)}%</b>
                  </div>
                ))}
              </div>
              <p className="fine">
                Color width shows each language’s share. The shape of the wave is decorative.
                Smaller languages are grouped as Other when the legend is full.
              </p>
            </>
          )}
          {kind === "embed" && ribbon && (
            <>
              <p>
                Paste this into your README and commit the change. Your image refreshes at the same
                link.
              </p>
              <div className="formats">
                {formats.map((f) => (
                  <button
                    type="button"
                    key={f}
                    aria-pressed={f === format}
                    onClick={() => {
                      setFormat(f);
                      setCopyState("");
                    }}
                  >
                    {f}
                  </button>
                ))}
              </div>
              <textarea
                aria-label="Embed code"
                readOnly
                value={snippets[format]}
                ref={snippet}
                onFocus={(e) => e.target.select()}
                rows={3}
              />
              <button className="main-btn" type="button" onClick={copy}>
                {copyState === "Copied" ? <Check size={18} /> : <Copy size={18} />}
                {copyState === "Copied" ? "Copied" : "Copy " + format}
              </button>
              {copyState && copyState !== "Copied" && <p role="status">{copyState}</p>}
              <div className="check-section">
                <h3>Check the installation</h3>
                <p>
                  Look for this image in the public{" "}
                  <a
                    href={"https://github.com/" + readmePath(report.source)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {readmePath(report.source)}
                  </a>{" "}
                  README.md. We only record a successful check time.
                </p>
                <button
                  type="button"
                  className="secondary-btn"
                  disabled={verify === "Checking…"}
                  onClick={check}
                >
                  Check README
                </button>
                {verify && (
                  <p className="verified" role="status">
                    {verify.startsWith("Installed") && <CircleCheck size={18} />}
                    {verify}
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      </dialog>
    </section>
  );
}
