"use client";

import { useState } from "react";
import { ChevronDown } from "./icons";
import { faqs } from "./data";

function AnswerText({ index, text }: { index: number; text: string }) {
  if (index !== 1) return <p>{text}</p>;
  const parts: React.ReactNode[] = [];
  const links: { label: string; href: string }[] = [
    { label: "Next.js + Claude starter", href: "https://github.com/textura-agency/next16-claude-starter" },
    { label: "AI design vault", href: "https://github.com/textura-agency/ai-design-vault" },
  ];
  let rest = text;
  let key = 0;
  while (rest.length) {
    let earliest = -1;
    let link: { label: string; href: string } | null = null;
    for (const l of links) {
      const i = rest.indexOf(l.label);
      if (i !== -1 && (earliest === -1 || i < earliest)) {
        earliest = i;
        link = l;
      }
    }
    if (!link || earliest === -1) {
      parts.push(rest);
      break;
    }
    if (earliest > 0) parts.push(rest.slice(0, earliest));
    parts.push(
      <a key={key++} href={link.href} target="_blank" rel="noreferrer">
        {link.label}
      </a>
    );
    rest = rest.slice(earliest + link.label.length);
  }
  return <p>{parts}</p>;
}

export function FaqSection() {
  const [open, setOpen] = useState(0);

  return (
    <section id="faq" aria-labelledby="gl-faq-title">
      <div className="gl-faq-grid">
        <div className="gl-faq-copy">
          <span className="gl-eyebrow">FAQ</span>
          <h2 className="gl-h2" id="gl-faq-title">
            Frequently asked questions
          </h2>
        </div>
        <div className="gl-faq-panel">
          {faqs.map((item, i) => {
            const isOpen = open === i;
            return (
              <div key={item.q} className={`gl-faq-item${isOpen ? " is-open" : ""}`}>
                <h3 style={{ margin: 0 }}>
                  <button
                    type="button"
                    className="gl-faq-q"
                    aria-expanded={isOpen}
                    aria-controls={`gl-faq-a-${i}`}
                    id={`gl-faq-q-${i}`}
                    onClick={() => setOpen(isOpen ? -1 : i)}
                  >
                    {item.q}
                    <span className="gl-faq-icon" aria-hidden="true">
                      <ChevronDown size={15} />
                    </span>
                  </button>
                </h3>
                <div
                  className="gl-faq-a"
                  id={`gl-faq-a-${i}`}
                  role="region"
                  aria-labelledby={`gl-faq-q-${i}`}
                >
                  <div>
                    <AnswerText index={i} text={item.a} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
