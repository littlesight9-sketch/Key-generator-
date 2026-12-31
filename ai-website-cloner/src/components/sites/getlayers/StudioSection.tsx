import { Image as ImageIcon, Video } from "lucide-react";
import { ArrowUpRight, Sparkle, StudioCube } from "./icons";
import { toSource } from "./data";

const cards = [
  {
    title: "Create 3D scenes",
    text: "Start from a premium scene or generate a 3D model, then export it to your site.",
    video: "/sites/getlayers/home/generate-3d-card.mp4",
    poster: "/sites/getlayers/home/generate-3d-card-poster.webp",
    icon: "3d" as const,
  },
  {
    title: "Generate photos",
    text: "Prompt, add references, then relight, restyle and upscale.",
    video: "/sites/getlayers/home/generate-image-card.mp4",
    poster: "/sites/getlayers/home/generate-image-card-poster.webp",
    icon: "image" as const,
  },
  {
    title: "Generate videos",
    text: "Turn a prompt or a still into a clip, then trim, retime and upscale it to 4K.",
    video: "/sites/getlayers/home/generate-video-card.mp4",
    poster: "/sites/getlayers/home/generate-video-card-poster.webp",
    icon: "video" as const,
  },
];

export function StudioSection() {
  return (
    <section className="gl-shelf" id="studio" aria-labelledby="gl-studio-title">
      <div className="gl-studio-panel">
        <div className="gl-studio-head">
          <span className="gl-studio-brand">
            <StudioCube size={26} />
            GetLayers Studio
          </span>
          <h2 className="gl-h2" id="gl-studio-title">
            Make your own 3D, photos
            <br />
            and video for your site
          </h2>
          <p className="gl-studio-text">
            Build custom 3D scenes, generate 3D models, photos and videos, and upscale any picture
            or clip.
          </p>
          <a className="gl-btn-plain" href="https://studio.getlayers.ai/">
            Open the Studio
          </a>
        </div>

        <ul className="gl-studio-grid">
          {cards.map((card) => (
            <li key={card.title} className="gl-studio-card">
              <div className="gl-studio-card-media">
                <video
                  src={card.video}
                  poster={card.poster}
                  autoPlay
                  muted
                  loop
                  playsInline
                  preload="metadata"
                  aria-label={card.title}
                />
              </div>
              <div className="gl-studio-card-body">
                <span className="gl-tile-icon">
                  {card.icon === "3d" ? (
                    <StudioCube size={17} />
                  ) : card.icon === "image" ? (
                    <ImageIcon size={16} aria-hidden="true" />
                  ) : (
                    <Video size={16} aria-hidden="true" />
                  )}
                </span>
                <h3 className="gl-studio-card-title">{card.title}</h3>
                <p className="gl-studio-card-text">{card.text}</p>
              </div>
            </li>
          ))}
          <li className="gl-studio-card gl-studio-mcp">
            <span className="gl-eyebrow">
              <Sparkle size={12} /> MCP
            </span>
            <div className="gl-studio-card-body">
              <h3 className="gl-studio-card-title">Studio or MCP</h3>
              <p className="gl-studio-card-text">
                Generate in the Studio, or give your agent the same tools with the GetLayers MCP.
              </p>
            </div>
            <a className="gl-studio-mcp-link" href={toSource("/mcp")}>
              Explore MCP <ArrowUpRight size={13} />
            </a>
          </li>
        </ul>
      </div>
    </section>
  );
}
