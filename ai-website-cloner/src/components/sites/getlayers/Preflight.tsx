import { Code, Gauge, Layers, LayoutGrid, Search, Smartphone } from "lucide-react";
import { ArrowUpRight } from "./icons";
import { toSource } from "./data";

const seoChips = [
  "sitemap.xml",
  "robots.txt",
  "canonical",
  "meta description",
  "robots meta",
  "Open Graph",
  "Twitter card",
  "JSON-LD",
  "web manifest",
  "favicons + touch icon",
  "lang attribute",
  "semantic HTML",
];

const tree: { label: string; meta?: string; indent: number; hl?: boolean }[] = [
  { label: "flora/", indent: 0, hl: true },
  { label: ".claude/", meta: "agent harness", indent: 1, hl: true },
  { label: "settings.json", meta: "3 hooks", indent: 2 },
  { label: "skills/", meta: "16 skills", indent: 2, hl: true },
  { label: "optimize-load/", indent: 3, hl: true },
  { label: "optimize-performance/", indent: 3, hl: true },
  { label: "optimize-3d-scene/", indent: 3, hl: true },
  { label: "mobile-device-qa/", indent: 3, hl: true },
  { label: "commands/", meta: "11 commands", indent: 1 },
  { label: "new-page.md · section.md · qa.md · perf.md", indent: 2 },
  { label: "load.md · seo.md · ship.md · … 4 more", indent: 2 },
  { label: "agents/", meta: "4 subagents", indent: 1 },
  { label: "section-builder.md · motion-reviewer.md", indent: 2 },
  { label: "seo-auditor.md · vault-librarian.md", indent: 2 },
  { label: "rules/", meta: "10 rules", indent: 1 },
  { label: "motion.md · design-tokens.md · seo-robot.md", indent: 2 },
];

const rebuild = ["React", "Vue", "Svelte", "Astro", "Nuxt", "HTML", "WordPress", "Shopify", "Lovable", "Manus", "+ anything"];

export function Preflight() {
  return (
    <section className="gl-shelf" id="before-you-ask" aria-labelledby="gl-tp-title">
      <div className="gl-section-head">
        <div>
          <span className="gl-eyebrow">Before you ask</span>
          <h2 className="gl-h2" id="gl-tp-title">
            Fast, findable, and yours to rebuild
          </h2>
        </div>
      </div>

      <div className="gl-tp-grid">
        {/* Performance */}
        <article className="gl-tp-card">
          <div className="gl-tp-copy">
            <span className="gl-tp-icon">
              <Gauge size={18} aria-hidden="true" />
            </span>
            <div>
              <h3 className="gl-tp-title">Optimized for performance</h3>
              <p className="gl-tp-text">
                Google PageSpeed Insights · mobile on a Moto G Power, Slow 4G
              </p>
            </div>
          </div>
          <div className="gl-tp-panel">
            <div className="gl-gauges">
              <div className="gl-gauge">
                <div className="gl-ring" style={{ ["--p" as string]: 98 }}>
                  <b>98</b>
                </div>
                <span className="gl-gauge-label">Mobile median</span>
              </div>
              <div className="gl-gauge">
                <div className="gl-ring" style={{ ["--p" as string]: 100 }}>
                  <b>100</b>
                </div>
                <span className="gl-gauge-label">Desktop median</span>
              </div>
            </div>
            <div className="gl-stats">
              <div className="gl-stat">
                <b>98</b>
                <span>Mobile</span>
              </div>
              <div className="gl-stat">
                <b>100</b>
                <span>Desktop</span>
              </div>
              <div className="gl-stat">
                <b>100</b>
                <span>Accessibility</span>
              </div>
              <div className="gl-stat">
                <b>100</b>
                <span>Best practices</span>
              </div>
            </div>
          </div>
        </article>

        {/* SEO */}
        <article className="gl-tp-card">
          <div className="gl-tp-copy">
            <span className="gl-tp-icon">
              <Search size={17} aria-hidden="true" />
            </span>
            <div>
              <h3 className="gl-tp-title">92 SEO, out of the box</h3>
              <p className="gl-tp-text">Built to be crawled, on mobile and desktop.</p>
            </div>
          </div>
          <div className="gl-tp-panel">
            <div className="gl-ring" style={{ ["--p" as string]: 92 }}>
              <b>92</b>
            </div>
            <div className="gl-seo-chips">
              {seoChips.map((chip) => (
                <span key={chip} className="gl-chip">
                  <i>✓</i>
                  {chip}
                </span>
              ))}
            </div>
          </div>
        </article>

        {/* Every screen */}
        <article className="gl-tp-card">
          <div className="gl-tp-copy">
            <span className="gl-tp-icon">
              <Smartphone size={17} aria-hidden="true" />
            </span>
            <div>
              <h3 className="gl-tp-title">Designed for every screen</h3>
              <p className="gl-tp-text">
                Every template has <strong>its own laptop, tablet and mobile layout</strong>.
              </p>
              <div className="gl-tp-links" style={{ marginTop: 16 }}>
                <a
                  className="gl-btn-plain gl-btn-sm"
                  href="https://storage.getlayers.ai/reports/flora-pagespeed-mobile-298bbcc72a.html"
                >
                  Flora mobile report <ArrowUpRight size={12} />
                </a>
                <a
                  className="gl-btn-plain gl-btn-sm"
                  href="https://storage.getlayers.ai/reports/flora-pagespeed-desktop-a887b3c77f.html"
                >
                  Flora desktop report <ArrowUpRight size={12} />
                </a>
              </div>
            </div>
          </div>
          <div className="gl-tp-panel">
            <div className="gl-screens">
              <div className="gl-screen-desktop">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/sites/getlayers/home/flora-desktop-scroll-poster.webp"
                  alt="The Flora template on a desktop screen."
                  loading="lazy"
                />
              </div>
              <div className="gl-screen-phone">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/sites/getlayers/home/flora-phone-scroll-poster.webp"
                  alt="The Flora template's phone layout."
                  loading="lazy"
                />
              </div>
            </div>
          </div>
        </article>

        {/* Source code */}
        <article className="gl-tp-card">
          <div className="gl-tp-copy">
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%" }}>
              <span className="gl-tp-icon">
                <Code size={17} aria-hidden="true" />
              </span>
              <span className="gl-tp-badge" style={{ alignSelf: "center" }}>
                ✦ Full Stack
              </span>
            </div>
            <div>
              <h3 className="gl-tp-title">Source code with AI orchestration</h3>
              <p className="gl-tp-text">
                A real Next.js project, with the rules and docs your coding agent reads{" "}
                <strong>before it touches anything</strong>.
              </p>
            </div>
          </div>
          <div className="gl-tp-panel" style={{ alignItems: "stretch", justifyContent: "flex-start" }}>
            <div className="gl-tree">
              {tree.map((row) => (
                <div key={row.label} className={`gl-tree-row${row.hl ? " hl" : ""}`} style={{ paddingLeft: row.indent * 12 }}>
                  <span>{row.label}</span>
                  {row.meta && <em>{row.meta}</em>}
                </div>
              ))}
              <div className="gl-tree-foot">
                Built on our starter
                <br />
                <b>15+ skills</b>
                <b>10+ commands</b>
                <b>4 subagents</b>
                <b>50+ docs notes</b>
              </div>
            </div>
          </div>
        </article>

        {/* Ships as Next.js */}
        <article className="gl-tp-card">
          <div className="gl-tp-copy">
            <span className="gl-tp-icon">
              <Layers size={17} aria-hidden="true" />
            </span>
            <div>
              <h3 className="gl-tp-title">Ships as Next.js.</h3>
              <p className="gl-tp-text">Rebuilds wherever your AI writes code.</p>
            </div>
          </div>
          <div className="gl-tp-panel">
            <div className="gl-stack-groups">
              <div>
                <div className="gl-stack-label">Source</div>
                <div className="gl-stack-chips">
                  <span className="gl-stack-chip is-source">
                    <b>N</b> Next.js
                  </span>
                </div>
              </div>
              <div>
                <div className="gl-stack-label">Rebuild with your AI</div>
                <div className="gl-stack-chips">
                  {rebuild.map((name) => (
                    <span key={name} className="gl-stack-chip">
                      {name}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </article>

        {/* Check the numbers */}
        <article className="gl-tp-card">
          <div className="gl-tp-copy">
            <span className="gl-tp-icon">
              <LayoutGrid size={17} aria-hidden="true" />
            </span>
            <div>
              <h3 className="gl-tp-title">Check the numbers yourself</h3>
              <p className="gl-tp-text">
                Open any template: its <strong>Performance</strong> tab shows how smoothly it
                scrolls, its <strong>SEO</strong> tab the full PageSpeed reports.
              </p>
              <div className="gl-tp-links" style={{ marginTop: 16 }}>
                <a className="gl-btn-plain gl-btn-sm" href={toSource("/templates")}>
                  Browse templates <ArrowUpRight size={12} />
                </a>
              </div>
            </div>
          </div>
          <div className="gl-tp-panel">
            <div className="gl-gauges">
              <div className="gl-gauge">
                <div className="gl-ring" style={{ ["--p" as string]: 98 }}>
                  <b>98</b>
                </div>
                <span className="gl-gauge-label">Mobile</span>
              </div>
              <div className="gl-gauge">
                <div className="gl-ring" style={{ ["--p" as string]: 100 }}>
                  <b>100</b>
                </div>
                <span className="gl-gauge-label">Desktop</span>
              </div>
              <div className="gl-gauge">
                <div className="gl-ring" style={{ ["--p" as string]: 92 }}>
                  <b>92</b>
                </div>
                <span className="gl-gauge-label">SEO</span>
              </div>
            </div>
          </div>
        </article>
      </div>
    </section>
  );
}
