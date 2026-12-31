import { toSource, tools } from "./data";

export function ToolsSection() {
  const loop = [...tools, ...tools];
  return (
    <section className="gl-shelf" id="tools" aria-labelledby="gl-tools-title">
      <div className="gl-section-head">
        <div>
          <span className="gl-eyebrow">New tools monthly</span>
          <h2 className="gl-h2" id="gl-tools-title">
            AI design tools
          </h2>
          <p className="gl-tools-sub">
            Create unique effects for your design. Tune them in the browser, copy the prompt, or{" "}
            <strong>pull them in over MCP</strong>.
          </p>
        </div>
        <a className="gl-arrow-link" href={toSource("/tools")}>
          All tools <span aria-hidden="true">→</span>
        </a>
      </div>

      <div className="gl-slider" role="region" aria-label="AI design tools carousel">
        <div className="gl-slider-track">
          {loop.map((tool, i) => {
            const isClone = i >= tools.length;
            return (
              <a
                key={`${tool.slug}-${i}`}
                className="gl-tool"
                href={toSource(`/tools/${tool.slug}`)}
                aria-hidden={isClone || undefined}
                tabIndex={isClone ? -1 : undefined}
              >
                <div className="gl-thumb">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/sites/getlayers/tools/${tool.slug}.webp`}
                    alt={isClone ? "" : tool.title}
                    loading="lazy"
                    decoding="async"
                  />
                  {tool.isNew && <span className="gl-thumb-new">New</span>}
                </div>
                <div className="gl-meta">
                  <span className="gl-tool-title">{tool.title}</span>
                  <span className="gl-tool-cat">{tool.category}</span>
                </div>
              </a>
            );
          })}
        </div>
      </div>
    </section>
  );
}
