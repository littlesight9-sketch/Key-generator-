import { shelves, toSource } from "./data";
import { FigmaMark, HeartIcon } from "./icons";

export function Hero() {
  return (
    <section className="gl-hero" aria-label="Intro">
      <div className="gl-hero-stage">
        <div className="gl-hero-bg" aria-hidden="true" />
        <div className="gl-hero-content">
          <span className="gl-eyebrow">Trusted by 1,000+ creators</span>
          <h1 className="gl-hero-title">
            Cinematic AI sites, <br className="gl-hero-br" />
            made easy
          </h1>
          <p className="gl-hero-sub">
            Copy a prompt, paste it into your AI, and launch a site that doesn&apos;t look
            AI-made.
          </p>
          <div className="gl-hero-cta">
            <a className="gl-btn" href={toSource("/pricing")}>
              Get unlimited access
              <span className="gl-btn-circle" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 2.6c.28 0 .52.19.6.46l.96 3.3a5 5 0 0 0 3.44 3.44l3.3.96a.62.62 0 0 1 0 1.19l-3.3.96a5 5 0 0 0-3.44 3.44l-.96 3.3a.62.62 0 0 1-1.19 0l-.96-3.3a5 5 0 0 0-3.44-3.44l-3.3-.96a.62.62 0 0 1 0-1.19l3.3-.96a5 5 0 0 0 3.44-3.44l.96-3.3a.62.62 0 0 1 .6-.46Z" />
                  <path d="M19.3 15.4c.12 0 .22.08.26.19l.33 1.13c.2.7.75 1.24 1.44 1.44l1.13.33a.27.27 0 0 1 0 .51l-1.13.33c-.7.2-1.24.75-1.44 1.44l-.33 1.13a.27.27 0 0 1-.51 0l-.33-1.13a2.25 2.25 0 0 0-1.44-1.44l-1.13-.33a.27.27 0 0 1 0-.51l1.13-.33c.7-.2 1.24-.75 1.44-1.44l.33-1.13a.27.27 0 0 1 .25-.19Z" />
                </svg>
              </span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

export function ShelfSection({ shelfIndex }: { shelfIndex: number }) {
  const shelf = shelves[shelfIndex];
  return (
    <section className="gl-shelf" id={shelf.id} aria-labelledby={`gl-${shelf.id}-title`}>
      <div className="gl-section-head">
        <div>
          <span className="gl-eyebrow">{shelf.eyebrow}</span>
          <h2 className="gl-h2" id={`gl-${shelf.id}-title`}>
            {shelf.title}
          </h2>
        </div>
        <a className="gl-arrow-link" href={toSource(shelf.allHref)}>
          {shelf.allLabel} <span aria-hidden="true">→</span>
        </a>
      </div>

      <div className="gl-capped">
        <div className="gl-grid gl-grid-capped">
          {shelf.items.map((item) => (
            <a key={item.title} className="gl-card" href={toSource(item.href)}>
              <div className="gl-thumb">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.img} alt={item.title} loading="lazy" decoding="async" />
                {item.isNew && <span className="gl-thumb-new">New</span>}
                {shelf.showLikes && item.likes !== undefined && (
                  <span className="gl-likes">
                    {item.likes}
                    <HeartIcon size={11} />
                  </span>
                )}
                {item.figma && (
                  <span className="gl-figma-badge" role="img" aria-label="Figma file available">
                    <FigmaMark size={8} />
                  </span>
                )}
              </div>
              <div className="gl-meta">
                <span className="gl-card-title">
                  {item.title}
                  {item.free && <span className="gl-free">Free</span>}
                </span>
                <span className="gl-cat">{item.category}</span>
              </div>
            </a>
          ))}
        </div>
        <a className="gl-explore-btn" href={toSource(shelf.allHref)}>
          {shelf.exploreLabel}
        </a>
      </div>
    </section>
  );
}
