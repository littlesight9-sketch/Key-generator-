"use client";

import { useState } from "react";
import Link from "next/link";
import { FigmaMark, Logo, SearchIcon, Sparkle, StudioCube, UserIcon } from "./icons";
import { nav, toSource } from "./data";

export function Header() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <header className="gl-header">
        <Link href="/" aria-label="getlayers — home" className="gl-logo-link">
          <Logo />
        </Link>

        <div className="gl-header-center">
          <a
            className="gl-pill gl-search"
            href={toSource("/templates")}
            aria-label="Search the library"
          >
            <SearchIcon size={15} />
            <span className="gl-kbd">/</span>
          </a>
          <nav className="gl-pill gl-nav" aria-label="Primary">
            {nav.primary.map((item) => (
              <a key={item.label} href={toSource(item.href)}>
                {item.label}
              </a>
            ))}
          </nav>
          <a className="gl-pill gl-pill-cta gl-pill-studio" href={nav.studio}>
            <StudioCube size={17} />
            Studio
            <span className="gl-new-badge">New</span>
          </a>
          <a className="gl-pill gl-pill-cta" href={toSource("/mcp")}>
            <Sparkle size={14} />
            MCP
          </a>
          <a className="gl-pill gl-pill-cta" href={toSource("/figma")}>
            <FigmaMark size={11} />
            Figma
          </a>
        </div>

        <a className="gl-pill gl-signin" href={toSource("/sign-in")}>
          <span className="gl-signin-icon">
            <UserIcon size={15} />
          </span>
          Sign in
        </a>

        <button
          type="button"
          className="gl-pill gl-burger"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls="gl-mobile-menu"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          ) : (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="M4 8h16M4 16h16" />
            </svg>
          )}
        </button>
      </header>

      {open && (
        <div id="gl-mobile-menu" className="gl-mobile-menu">
          {nav.primary.map((item) => (
            <a key={item.label} href={toSource(item.href)} onClick={() => setOpen(false)}>
              {item.label}
            </a>
          ))}
          <div className="gl-mobile-cta">
            <a href={nav.studio} onClick={() => setOpen(false)}>
              Studio
            </a>
            <a href={toSource("/mcp")} onClick={() => setOpen(false)}>
              MCP
            </a>
            <a href={toSource("/figma")} onClick={() => setOpen(false)}>
              Figma
            </a>
            <a href={toSource("/sign-in")} onClick={() => setOpen(false)}>
              Sign in
            </a>
          </div>
        </div>
      )}
    </>
  );
}
