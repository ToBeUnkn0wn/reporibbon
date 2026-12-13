# RepoRibbon renderer

Generate an SVG from a public GitHub username, organization or repository using Node.js 24 or later. The TypeScript renderer has no third-party runtime dependencies.

```sh
node reporibbon.mjs octocat --layout strip --mode auto --out languages.svg
node reporibbon.mjs microsoft/vscode --layout compact --palette tide --out project.svg
node reporibbon.mjs --help
npm test
```

Replace the example name with your public source. Existing files are preserved. Copy the generated file into your repository and use `![Languages](./languages.svg)` in your README. Use the [hosted editor](https://reporibbon.pages.dev/) to get a live, periodically updated link instead.

Wave is 720 × 222, Strip is 720 × 88 and Compact is 495 × 195. Profiles count the primary languages of classified repositories among the last 100 pushed public projects. Archived projects and forks are off by default. Individual repositories use code bytes. Width encodes the language share and wave amplitude is decorative. The public GitHub API may temporarily rate-limit requests.

MIT licensed. See LICENSE.