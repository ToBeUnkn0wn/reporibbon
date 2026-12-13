import Editor from "./editor";
import { Code2, FileCode, RefreshCw, SlidersHorizontal, Plus } from "lucide-react";
const faqs = [
  [
    "What do the percentages mean?",
    <>
      For a profile or organization, we count the primary language of each eligible public
      repository once. We look at up to 100 repositories ordered by most recent push. Repositories
      without a detected language are skipped. Forks and archived repositories are off by default.
      For one repository, we use the number of bytes GitHub reports for each language. These figures
      describe code distribution, not time spent or skill.
    </>,
  ],
  [
    "How often does a live ribbon change?",
    <>
      The first request after 12 hours fetches fresh data. Image caches, including GitHub’s, may
      show the previous version for longer. If GitHub is temporarily unavailable, we can use the
      last successful result for up to seven days. An SVG download is a snapshot that stays as it
      was when saved.
    </>,
  ],
  [
    "Can I use a ribbon next to another stats card?",
    <>
      Yes. Compact is always 495 × 195 pixels, even when the language list changes. Strip stays at
      720 × 88 pixels. For a two-column README, choose HTML when copying your link and set the image
      width to 49%.
    </>,
  ],
  [
    "What does RepoRibbon store?",
    <>
      We cache the public source name and aggregated language counts. A live link stores its public
      source, design and creation time, plus when the image was last requested. The optional README
      check reads the public README.md on the default branch and records a successful check time. We
      don’t store that file, request account credentials, or use advertising cookies. Removing the embed from your README removes the image from that page.
    </>,
  ],
  [
    "Is it free?",
    <>
      Yes. All three layouts, hosted links and SVG downloads are free during the pilot. No payment
      details are required. You can also{" "}
      <a href="/reporibbon-renderer.zip" download>download the standalone renderer (ZIP)</a>{" "}
      to generate images locally.
    </>,
  ],
] as const;
function Brand() {
  return (
    <a className="brand" href="#top" aria-label="RepoRibbon home">
      <img src="/favicon.svg" width={35} height={35} alt="" />
      RepoRibbon
    </a>
  );
}
export default function Home() {
  return (
    <>
      <header id="top">
        <nav className="wrap" aria-label="Main navigation">
          <Brand />
          <div className="nav-links">
            <a href="#how">How it works</a>
            <a href="#faq">FAQ</a>
            <a className="repo-link" href="https://github.com/ToBeUnkn0wn/reporibbon" target="_blank" rel="noopener noreferrer" title="Open the source on GitHub">
              <Code2 size={18} /> Source<span> code</span>
            </a>
          </div>
        </nav>
      </header>
      <main className="wrap">
        <div className="intro">
          <h1>
            Your GitHub stack, <span>in color.</span>
          </h1>
          <p>Turn a profile or repository into a live language card for your README.</p>
        </div>
        <Editor />
        <section className="how" id="how">
          <h2>From GitHub to your README</h2>
          <div className="steps">
            <div>
              <SlidersHorizontal />
              <h3>Make it yours</h3>
              <p>
                Load a public username or repository. Choose a layout and palette, then tune the
                details in the preview.
              </p>
            </div>
            <div>
              <FileCode />
              <h3>Paste one line</h3>
              <p>
                Create a live link and copy the Markdown into your README. Commit the change to show
                your ribbon.
              </p>
            </div>
            <div>
              <RefreshCw />
              <h3>Keep it current</h3>
              <p>
                RepoRibbon refreshes the data when your image is requested after 12 hours. The link
                stays the same.
              </p>
            </div>
          </div>
        </section>
        <section className="faq" id="faq">
          <h2>Common questions</h2>
          <div>
            {faqs.map(([q, a]) => (
              <details key={q}>
                <summary>
                  {q}
                  <Plus aria-hidden="true" size={19} />
                </summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <footer className="wrap">
        <Brand />
        <span>Independent project · Built for public repositories</span>
        <a href="#faq">Data and privacy</a>
      </footer>
    </>
  );
}
