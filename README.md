# RepoRibbon

[Open the editor](https://reporibbon.pages.dev/) · [CLI guide](reporibbon/README.md) · [简体中文](reporibbon/README.zh-CN.md)

Generate a language chart that keeps the same dimensions as your project changes. Provide a public GitHub username, organization or `owner/repository`. No sign-in or personal access token required.

![Example of a Wave card with five languages using illustrative data](examples/wave.svg)

## Choose a shape

| Layout | Canvas | Use |
|---|---|---|
| [Wave](https://reporibbon.pages.dev/?layout=wave) | 720 × 222 | Profile header |
| [Strip](https://reporibbon.pages.dev/?layout=strip&mode=auto) | 720 × 88 | Segmented bar with a one-line legend |
| [Compact](https://reporibbon.pages.dev/?layout=compact&mode=auto) | 495 × 195 | Two matching cards side by side |

![Example of a Strip card with a single legend row](examples/strip.svg)

## Use a live link

Choose **Load**, adjust the design, then choose **Create live link**. Copy the Markdown into a README and commit. The first image request after 12 hours refreshes the public data. External image caches may delay the update. The optional check looks for the exact image URL in the default branch’s public `README.md`.

Profiles count the primary language of each classified public repository from up to 100 most recently pushed projects. Forks and archived repositories are excluded by default. Single-repository charts measure bytes. Color width represents share and wave height is decorative.

## Use a static image

Select **Download SVG** in the editor, or run the renderer on Node.js 24 or newer. The CLI needs no npm dependencies.

```sh
node reporibbon/reporibbon.mjs octocat --layout strip --mode auto --out languages.svg
node reporibbon/reporibbon.mjs --help
npm test
```

## Build the web app

```sh
npm ci
npm run build
```

The output is in `deploy/reporibbon/public`. To run the API locally, use the Cloudflare Wrangler CLI with a local D1 binding called `DB`. Initialize an empty local database once using the included SQL file.

```sh
npx wrangler d1 execute DB --local --file reporibbon/drizzle/0000_public_cards.sql
npx wrangler pages dev deploy/reporibbon/public --d1 DB
```

For a hosted instance, configure a Pages project with D1 bound as `DB` and set the product slug in `reporibbon/product.json`. The editor, renderer, database schema, and Worker are included. No production account settings are in the source.

MIT licensed. Font licenses are in `reporibbon/public/fonts`. Built with Codex. RepoRibbon is independent of GitHub.