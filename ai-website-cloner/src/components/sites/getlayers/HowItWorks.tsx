"use client";

import { useEffect, useRef, useState } from "react";
import { LayoutGrid, Rocket, SlidersHorizontal } from "lucide-react";
import { Sparkle } from "./icons";
import { toSource } from "./data";

const yoursTabs = [
  { id: "scene", label: "3D scene", video: "/sites/getlayers/home/hiw-yours-scene-v2.mp4", poster: "/sites/getlayers/home/hiw-yours-scene-v2-poster.webp" },
  { id: "gradient", label: "Gradient", video: "/sites/getlayers/home/hiw-yours-gradient-v1.mp4", poster: "/sites/getlayers/home/hiw-yours-gradient-v1-poster.webp" },
  { id: "tool", label: "AI tool", video: "/sites/getlayers/home/hiw-yours-tool-v2.mp4", poster: "/sites/getlayers/home/hiw-yours-tool-v2-poster.webp" },
];

const media = [
  {
    video: "/sites/getlayers/home/hiw-find-v2.mp4",
    poster: "/sites/getlayers/home/hiw-find-v2-poster.webp",
    caption: "One search across the library, then the Relay template previewed on desktop, laptop and phone.",
  },
  {
    video: yoursTabs[0].video,
    poster: yoursTabs[0].poster,
    caption: "Tune a 3D scene in the browser",
  },
  {
    video: "/sites/getlayers/home/hiw-ship-v2.mp4",
    poster: "/sites/getlayers/home/hiw-ship-v2-poster.webp",
    caption: "The copied prompts pasted into Claude Code, and the restyled site live on localhost.",
  },
  {
    video: "/sites/getlayers/home/hiw-agent-v2.mp4",
    poster: "/sites/getlayers/home/hiw-agent-v2-poster.webp",
    caption: "One sentence in; the agent finds, tunes, builds and ships the site.",
  },
];

export function HowItWorks() {
  const [active, setActive] = useState(0);
  const [tab, setTab] = useState(yoursTabs[0].id);
  const refs = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    const nodes = refs.current.filter(Boolean) as HTMLElement[];
    if (!nodes.length) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible) {
          const idx = Number((visible.target as HTMLElement).dataset.index);
          if (!Number.isNaN(idx)) setActive(idx);
        }
      },
      { rootMargin: "-35% 0px -35% 0px", threshold: [0, 0.25, 0.5, 0.75, 1] }
    );
    nodes.forEach((n) => observer.observe(n));
    return () => observer.disconnect();
  }, []);

  const activeTab = yoursTabs.find((t) => t.id === tab) ?? yoursTabs[0];

  return (
    <section className="gl-shelf" id="how-it-works" aria-labelledby="gl-hiw-title">
      <div className="gl-hiw-grid">
        <div className="gl-hiw-copy">
          <span className="gl-eyebrow">
            <Sparkle size={13} /> How it works
          </span>
          <h2 className="gl-h2" id="gl-hiw-title">
            One prompt from idea to interface
          </h2>
          <p className="gl-hiw-sub">Everything you need to build a cinematic website with AI</p>

          <ol className="gl-steps" style={{ listStyle: "none", padding: 0, margin: "34px 0 0" }}>
            <li className={`gl-step${active === 0 ? " is-active" : ""}`}>
              <span className="gl-step-icon">
                <LayoutGrid size={16} aria-hidden="true" />
              </span>
              <div>
                <h3 className="gl-step-title">Find it</h3>
                <div className="gl-step-body">
                  <div>
                    <p className="gl-step-text">
                      One search across <strong>templates, sections, 3D scenes, backgrounds,
                      gradients and AI Design Tools</strong>.
                    </p>
                    <div className="gl-stack-chips" style={{ marginTop: 12 }}>
                      {["Templates", "Sections", "3D Scenes", "Backgrounds", "Gradients"].map((c) => (
                        <span key={c} className="gl-stack-chip">
                          {c}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </li>

            <li className={`gl-step${active === 1 ? " is-active" : ""}`}>
              <span className="gl-step-icon">
                <SlidersHorizontal size={16} aria-hidden="true" />
              </span>
              <div>
                <h3 className="gl-step-title">Make it yours</h3>
                <div className="gl-step-body">
                  <div>
                    <p className="gl-step-text">
                      Use ours as the foundation and <strong>build a website nobody else has</strong>:
                      compose your own scenes, sections and a lot more.
                    </p>
                    <div className="gl-seg" role="group" aria-label="Make it yours examples">
                      {yoursTabs.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          aria-pressed={tab === t.id}
                          onClick={() => setTab(t.id)}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                    <a className="gl-step-link" href={toSource("/3d-scenes")}>
                      See all 3D scenes <span aria-hidden="true">→</span>
                    </a>
                  </div>
                </div>
              </div>
            </li>

            <li className={`gl-step${active === 2 ? " is-active" : ""}`}>
              <span className="gl-step-icon">
                <Rocket size={16} aria-hidden="true" />
              </span>
              <div>
                <h3 className="gl-step-title">Ship it</h3>
                <div className="gl-step-body">
                  <div>
                    <p className="gl-step-text">
                      Paste one prompt into Claude Code or Cursor. It&apos;s{" "}
                      <strong>live, fast and SEO-ready</strong>.
                    </p>
                    <div className="gl-step-stats">
                      <span className="gl-step-stat">
                        Mobile <b>98</b>
                      </span>
                      <span className="gl-step-stat">
                        Desktop <b>100</b>
                      </span>
                      <span className="gl-step-stat">
                        SEO <b>92</b>
                      </span>
                    </div>
                    <a className="gl-step-link" href={toSource("/docs")}>
                      Read the docs <span aria-hidden="true">→</span>
                    </a>
                  </div>
                </div>
              </div>
            </li>

            <li className={`gl-step${active === 3 ? " is-active" : ""}`}>
              <span className="gl-step-icon">
                <Sparkle size={15} />
              </span>
              <div>
                <h3 className="gl-step-title">Or let your agent do it all</h3>
                <div className="gl-step-body">
                  <div>
                    <p className="gl-step-text">
                      One sentence. The GetLayers MCP <strong>finds, tunes, builds and ships</strong>{" "}
                      the whole site, at machine speed.
                    </p>
                    <a className="gl-step-link" href={toSource("/mcp")}>
                      Explore MCP <span aria-hidden="true">→</span>
                    </a>
                  </div>
                </div>
              </div>
            </li>
          </ol>
        </div>

        <div className="gl-hiw-media">
          {media.map((item, i) => (
            <figure
              key={item.video}
              ref={(el) => {
                refs.current[i] = el;
              }}
              data-index={i}
              className="gl-media-card"
              style={{ margin: 0 }}
            >
              <video
                key={i === 1 ? activeTab.video : item.video}
                src={i === 1 ? activeTab.video : item.video}
                poster={i === 1 ? activeTab.poster : item.poster}
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
                aria-label={item.caption}
              />
              <figcaption className="gl-media-caption">
                {i === 1 && activeTab.id !== "scene"
                  ? `Tune a ${activeTab.label.toLowerCase()} in the browser`
                  : item.caption}
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
