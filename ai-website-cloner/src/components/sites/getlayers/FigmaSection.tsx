import { Box, Frame, Layers } from "lucide-react";
import { FigmaMark } from "./icons";
import { toSource } from "./data";

export function FigmaSection() {
  return (
    <section className="gl-shelf" id="figma-plugin" aria-labelledby="gl-figma-title">
      <div className="gl-figma-panel">
        <div className="gl-figma-copy">
          <span className="gl-eyebrow">
            <FigmaMark size={10} /> Figma plugin
          </span>
          <h2 className="gl-h2" id="gl-figma-title">
            GetLayers, in
            <br />
            your Figma file
          </h2>
          <p className="gl-figma-text">
            Templates and sections arrive as <strong>real editable Figma designs</strong>, which you
            can then <strong>rebuild with GetLayers MCP</strong>.
          </p>
          <ul className="gl-feature-list">
            <li>
              <span className="gl-tile-icon">
                <Frame size={16} aria-hidden="true" />
              </span>
              Templates arrive as editable design
            </li>
            <li>
              <span className="gl-tile-icon">
                <Layers size={16} aria-hidden="true" />
              </span>
              Gradients tuned live, placed as seen
            </li>
            <li>
              <span className="gl-tile-icon">
                <Box size={16} aria-hidden="true" />
              </span>
              3D scenes and backgrounds, image or video
            </li>
          </ul>
          <a className="gl-btn-plain" href={toSource("/figma")}>
            Explore plugin
          </a>
        </div>
        <div className="gl-figma-stage">
          <video
            src="/sites/getlayers/figma-hero-v3.mp4"
            poster="/sites/getlayers/figma-hero-v3.webp"
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            aria-label="GetLayers plugin running inside a Figma file"
          />
        </div>
      </div>
    </section>
  );
}
