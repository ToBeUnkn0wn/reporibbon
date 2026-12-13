#!/usr/bin/env node
import { writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { fetchReport } from "./lib/github.ts";
import {
  aggregate,
  layouts,
  modes,
  normalize,
  options,
  palettes,
  renderRibbon,
} from "./lib/ribbon.ts";

const help = `Usage: node reporibbon.mjs owner[/repo] [options]

--layout      wave, strip, compact            (default wave)
--mode        dark, light, auto               (default dark)
--palette     studio, berry, tide, ember, github
--forks       include forks in profile mode
--archived    include archived projects in profile mode
--no-border   omit the card border
--no-percent  omit percentages
--out         write to a new .svg file, otherwise print SVG to stdout
--help        show this message`;
async function main() {
  const { values: v, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      layout: { type: "string" },
      mode: { type: "string" },
      palette: { type: "string" },
      forks: { type: "boolean" },
      archived: { type: "boolean" },
      "no-percent": { type: "boolean" },
      "no-border": { type: "boolean" },
      out: { type: "string" },
      help: { type: "boolean" },
    },
  });
  if (v.help) {
    console.log(help);
    return;
  }
  const source = normalize(positionals[0]);
  if (!source || positionals.length !== 1) throw new Error(help);
  if (v.layout !== undefined && !layouts.includes(v.layout))
    throw new Error("Unknown layout. See --help.");
  if (v.mode !== undefined && !modes.includes(v.mode)) throw new Error("Unknown mode. See --help.");
  if (v.palette !== undefined && !Object.hasOwn(palettes, v.palette))
    throw new Error("Unknown palette. See --help.");
  if (v.out !== undefined && !/\.svg$/i.test(v.out))
    throw new Error("Use an .svg extension with --out.");
  const design = options({ ...v, percent: !v["no-percent"], border: !v["no-border"] });
  const report = await fetchReport(source);
  if (!aggregate(report, design).length)
    throw new Error("No classified languages for these filters.");
  const svg = renderRibbon(report, design);
  if (v.out) {
    await writeFile(v.out, svg + "\n", { encoding: "utf8", flag: "wx" });
  } else process.stdout.write(svg + "\n");
}
main().catch((error) => {
  console.error(
    error.code === "EEXIST" ? "File already exists. Choose a new output name." : error.message,
  );
  process.exitCode = 1;
});
