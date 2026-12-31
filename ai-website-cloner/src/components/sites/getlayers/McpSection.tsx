"use client";

import { useState } from "react";
import { FigmaMark, Sparkle } from "./icons";
import { toSource } from "./data";

const tabs = [
  {
    id: "figma",
    label: "Figma to live site",
    isNew: true,
    video: "/sites/getlayers/home/mcp-figma-rebuild-v4.mp4",
    poster: "/sites/getlayers/home/mcp-figma-rebuild-v4-poster.webp",
    icon: "figma" as const,
  },
  {
    id: "website",
    label: "Build a website",
    video: "/sites/getlayers/home/mcp-website.mp4",
    poster: "/sites/getlayers/home/mcp-website-poster.webp",
    icon: "site" as const,
  },
  {
    id: "scene",
    label: "Design a 3D scene",
    video: "/sites/getlayers/home/mcp-scene.mp4",
    poster: "/sites/getlayers/home/mcp-scene-poster.webp",
    icon: "cube" as const,
  },
  {
    id: "asset",
    label: "Pull an asset",
    video: "/sites/getlayers/home/mcp-library.mp4",
    poster: "/sites/getlayers/home/mcp-library-poster.webp",
    icon: "asset" as const,
  },
  {
    id: "background",
    label: "Wire a background",
    video: "/sites/getlayers/home/mcp-background.mp4",
    poster: "/sites/getlayers/home/mcp-background-poster.webp",
    icon: "bg" as const,
  },
  {
    id: "motion",
    label: "Add motion & 3D",
    video: "/sites/getlayers/home/hiw-agent-v2.mp4",
    poster: "/sites/getlayers/home/hiw-agent-v2-poster.webp",
    icon: "spark" as const,
  },
];

function TabIcon({ name }: { name: (typeof tabs)[number]["icon"] }) {
  const common = {
    width: 15,
    height: 15,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.6,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  switch (name) {
    case "figma":
      return <FigmaMark size={10} />;
    case "site":
      return (
        <svg {...common}>
          <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
          <path d="M3.5 9h17M7 6.8h.01M9.5 6.8h.01" />
        </svg>
      );
    case "cube":
      return (
        <svg {...common}>
          <path d="M12 3 20 7.5v9L12 21l-8-4.5v-9L12 3Z" />
          <path d="M12 12 20 7.5M12 12v9M12 12 4 7.5" />
        </svg>
      );
    case "asset":
      return (
        <svg {...common}>
          <rect x="4" y="4" width="7" height="7" rx="1.5" />
          <rect x="13" y="4" width="7" height="7" rx="1.5" />
          <rect x="4" y="13" width="7" height="7" rx="1.5" />
          <path d="M16.5 13.5v6M13.5 16.5h6" />
        </svg>
      );
    case "bg":
      return (
        <svg {...common}>
          <path d="M4 16c3-6 6-8 9-5s5 2 7-2" />
          <path d="M4 20c3-5 6-6 9-3s5 2 7-1" />
        </svg>
      );
    default:
      return <Sparkle size={14} />;
  }
}

export function McpSection() {
  const [activeId, setActiveId] = useState(tabs[0].id);
  const active = tabs.find((t) => t.id === activeId) ?? tabs[0];

  return (
    <section id="mcp" aria-labelledby="gl-mcp-title">
      <div className="gl-mcp-grid">
        <div className="gl-mcp-copy">
          <h2 className="gl-h2" id="gl-mcp-title">
            Imagine your own agent
            <br />
            with all of this power
          </h2>
          <p className="gl-mcp-text">
            Connect to the GetLayers MCP and{" "}
            <strong>build better, and faster, than anyone else.</strong>
          </p>
          <a className="gl-btn-plain" href={toSource("/mcp")}>
            Explore MCP
          </a>
        </div>

        <div>
          <div className="gl-mcp-card">
            <div className="gl-mcp-stage">
              <video
                key={active.video}
                src={active.video}
                poster={active.poster}
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
                aria-label={active.label}
              />
            </div>
            <div className="gl-mcp-tabs" role="tablist" aria-label="MCP examples">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={t.id === activeId}
                  className="gl-mcp-tab"
                  onClick={() => setActiveId(t.id)}
                >
                  {t.isNew && <span className="gl-new-badge gl-mcp-tab-new">New</span>}
                  <TabIcon name={t.icon} />
                  <span>{t.label}</span>
                  <span className="gl-mcp-tab-dot" aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>
          <p className="gl-mcp-caption">
            A template&apos;s headline, accent and hero scheme changed in Figma; the live site
            rebuilt from that frame.
          </p>
        </div>
      </div>
    </section>
  );
}
