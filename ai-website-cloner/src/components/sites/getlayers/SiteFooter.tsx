"use client";

import { useState } from "react";
import { footerColumns, toSource } from "./data";
import { ArrowUpRight, Logo } from "./icons";

function SocialGlyph({ name, size = 14 }: { name: string; size?: number }) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.6,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  switch (name) {
    case "instagram":
      return (
        <svg {...common}>
          <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
          <circle cx="12" cy="12" r="3.8" />
          <circle cx="17.2" cy="6.8" r="0.7" fill="currentColor" stroke="none" />
        </svg>
      );
    case "facebook":
      return (
        <svg {...common} fill="currentColor" stroke="none">
          <path d="M13.5 21v-7.2h2.5l.4-2.9h-2.9V9.1c0-.84.24-1.42 1.45-1.42h1.55V5.08c-.27-.04-1.2-.12-2.28-.12-2.26 0-3.8 1.38-3.8 3.9v2.04H8v2.9h2.42V21h3.08Z" />
        </svg>
      );
    case "pinterest":
      return (
        <svg {...common} fill="currentColor" stroke="none">
          <path d="M12 3a9 9 0 0 0-3.28 17.38c-.08-.74-.15-1.9.03-2.72.16-.74 1.06-4.73 1.06-4.73s-.27-.55-.27-1.36c0-1.28.74-2.23 1.66-2.23.78 0 1.16.59 1.16 1.3 0 .78-.5 1.96-.76 3.05-.22.92.46 1.67 1.36 1.67 1.64 0 2.89-1.72 2.89-4.21 0-2.2-1.58-3.74-3.84-3.74-2.61 0-4.14 1.96-4.14 3.98 0 .79.3 1.63.68 2.1a.27.27 0 0 1 .06.26c-.07.28-.22.9-.25 1.03-.04.16-.14.2-.31.12-1.16-.54-1.9-2.24-1.9-3.6 0-2.94 2.13-5.64 6.15-5.64 3.23 0 5.74 2.3 5.74 5.38 0 3.2-2.02 5.79-4.83 5.79-.94 0-1.83-.49-2.13-1.07l-.58 2.21c-.21.81-.78 1.82-1.16 2.44A9 9 0 1 0 12 3Z" />
        </svg>
      );
    case "x":
      return (
        <svg {...common} fill="currentColor" stroke="none">
          <path d="M17.6 3.5h3.04l-6.64 7.6L21.9 21h-6.11l-4.79-6.26L5.51 21H2.47l7.1-8.12L2.1 3.5h6.27l4.33 5.72L17.6 3.5Zm-1.07 15.7h1.69L7.5 5.2H5.68L16.53 19.2Z" />
        </svg>
      );
    case "linkedin":
      return (
        <svg {...common} fill="currentColor" stroke="none">
          <path d="M6.94 8.5H3.9V20h3.04V8.5ZM5.42 3.5a1.78 1.78 0 1 0 0 3.56 1.78 1.78 0 0 0 0-3.56ZM20.1 13.3c0-3-1.6-4.98-4.08-4.98-1.74 0-2.63.96-3.07 1.8V8.5H9.9V20h3.05v-6.02c0-1.6.3-3.14 2.29-3.14 1.96 0 1.98 1.83 1.98 3.24V20h3.05v-6.7h-.17Z" />
        </svg>
      );
    case "mail":
      return (
        <svg {...common}>
          <rect x="3" y="5.5" width="18" height="13" rx="2.5" />
          <path d="m4 7.5 8 5.6 8-5.6" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M3.5 12h17M12 3.5c2.4 2.5 3.5 5.3 3.5 8.5s-1.1 6-3.5 8.5c-2.4-2.5-3.5-5.3-3.5-8.5s1.1-6 3.5-8.5Z" />
        </svg>
      );
  }
}

export function SiteFooter() {
  const [email, setEmail] = useState("");
  const [note, setNote] = useState<string | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setNote("Enter your email address first.");
      return;
    }
    setNote("This clone is a static demo, so no email was sent or stored.");
  };

  return (
    <footer className="gl-footer">
      <div className="gl-footer-panel">
        <div className="gl-footer-top">
          <div className="gl-footer-brand">
            <Logo />
            <p>Build cinematic websites in minutes with GetLayers.</p>
            <hr className="gl-footer-divider" />
            <div className="gl-footer-digest">Fresh prompts, every Friday.</div>
            <p>Join the getlayers digest — new prompts and AI design news, once a week.</p>
            <form className="gl-newsletter" onSubmit={submit} noValidate>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                <rect x="3" y="5.5" width="18" height="13" rx="2.5" />
                <path d="m4 7.5 8 5.6 8-5.6" strokeLinecap="round" />
              </svg>
              <input
                type="email"
                name="email"
                placeholder="you@email.com"
                aria-label="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <button type="submit">Subscribe</button>
            </form>
            <p className="gl-newsletter-note" role="status">
              {note ?? "By subscribing, you agree to receive our weekly email digest."}
            </p>
          </div>

          {footerColumns.map((col) => (
            <div key={col.title} className="gl-footer-col">
              <h3>{col.title}</h3>
              <ul>
                {col.links.map((link) => {
                  const href = "external" in link && link.external ? link.href : link.href.startsWith("mailto:") || link.href.startsWith("http") ? link.href : toSource(link.href);
                  const isExternal = href.startsWith("http");
                  const hasIcon = "icon" in link && link.icon;
                  return (
                    <li key={link.label}>
                      <a
                        href={href}
                        {...(isExternal ? { target: "_blank", rel: "noreferrer" } : {})}
                        className={hasIcon ? "gl-social-link" : undefined}
                      >
                        {hasIcon && (
                          <span className="gl-social-icon">
                            <SocialGlyph name={(link as { icon: string }).icon} />
                          </span>
                        )}
                        {link.label}
                        {isExternal && <ArrowUpRight size={11} className="gl-ext-mark" />}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>

        <div className="gl-footer-bottom">© 2026 getlayers · textura.agency</div>
        <div className="gl-footer-word" aria-hidden="true">
          getlayers
        </div>
      </div>
    </footer>
  );
}
