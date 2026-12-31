import { toSource } from "./data";
import { StarBurst } from "./icons";

export function CtaSection() {
  return (
    <section id="get-started" aria-labelledby="gl-cta-title">
      <div className="gl-cta-stage">
        <div className="gl-cta-beam" aria-hidden="true" />
        <div>
          <h2 className="gl-h2" id="gl-cta-title">
            Every layer, in one place
          </h2>
          <p className="gl-cta-text">The fastest growing library empowering AI design workflows.</p>
          <div className="gl-cta-actions">
            <a className="gl-btn" href={toSource("/pricing")}>
              See plans
              <span className="gl-btn-circle" aria-hidden="true">
                <StarBurst size={18} />
              </span>
            </a>
            <a className="gl-btn-plain" href={toSource("/templates")}>
              Explore Library
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
