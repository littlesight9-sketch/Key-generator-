import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

export function LogoMark({ size = 28, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      <defs>
        <linearGradient id="gl-logo-grad" x1="3" y1="2" x2="25" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#e8eaef" />
          <stop offset="0.5" stopColor="#bcc0ca" />
          <stop offset="1" stopColor="#e8eaef" />
        </linearGradient>
      </defs>
      <path d="M14 16 24.5 21 14 26 3.5 21Z" fill="url(#gl-logo-grad)" fillOpacity="0.3" />
      <path d="M14 9 24.5 14 14 19 3.5 14Z" fill="url(#gl-logo-grad)" fillOpacity="0.6" />
      <path d="M14 2 24.5 7 14 12 3.5 7Z" fill="url(#gl-logo-grad)" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="gl-logo">
      <LogoMark size={26} />
      <span className="gl-logo-text">getlayers</span>
    </span>
  );
}

export function FigmaMark({ size = 12, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size * 1.5}
      viewBox="0 0 38 57"
      fill="currentColor"
      aria-hidden="true"
      {...props}
    >
      <path fill="#F24E1E" d="M19 0H9.5a9.5 9.5 0 0 0 0 19H19V0Z" />
      <path fill="#FF7262" d="M19 0h9.5a9.5 9.5 0 0 1 0 19H19V0Z" />
      <path fill="#A259FF" d="M0 28.5A9.5 9.5 0 0 1 9.5 19H19v19H9.5A9.5 9.5 0 0 1 0 28.5Z" />
      <path fill="#1ABCFE" d="M19 28.5a9.5 9.5 0 1 1 19 0 9.5 9.5 0 0 1-19 0Z" />
      <path fill="#0ACF83" d="M0 47.5A9.5 9.5 0 0 1 9.5 38H19v9.5a9.5 9.5 0 1 1-19 0Z" />
    </svg>
  );
}

export function Sparkle({ size = 16, ...props }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M12 2.5c.24 0 .45.16.52.39l1.2 3.87a5.2 5.2 0 0 0 3.42 3.42l3.87 1.2a.54.54 0 0 1 0 1.04l-3.87 1.2a5.2 5.2 0 0 0-3.42 3.42l-1.2 3.87a.54.54 0 0 1-1.04 0l-1.2-3.87a5.2 5.2 0 0 0-3.42-3.42l-3.87-1.2a.54.54 0 0 1 0-1.04l3.87-1.2a5.2 5.2 0 0 0 3.42-3.42l1.2-3.87A.54.54 0 0 1 12 2.5Z" />
      <path d="M19.2 15.6c.11 0 .21.07.24.18l.45 1.45a2 2 0 0 0 1.3 1.3l1.45.45a.25.25 0 0 1 0 .48l-1.45.45a2 2 0 0 0-1.3 1.3l-.45 1.45a.25.25 0 0 1-.48 0l-.45-1.45a2 2 0 0 0-1.3-1.3l-1.45-.45a.25.25 0 0 1 0-.48l1.45-.45a2 2 0 0 0 1.3-1.3l.45-1.45a.25.25 0 0 1 .24-.18Z" />
    </svg>
  );
}

export function StarBurst({ size = 22, ...props }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M12 1.6c.3 0 .56.2.64.49l1.02 3.54a5.1 5.1 0 0 0 3.52 3.52l3.54 1.02a.66.66 0 0 1 0 1.27l-3.54 1.02a5.1 5.1 0 0 0-3.52 3.52l-1.02 3.54a.66.66 0 0 1-1.27 0l-1.02-3.54a5.1 5.1 0 0 0-3.52-3.52L2.29 11.44a.66.66 0 0 1 0-1.27l3.54-1.02a5.1 5.1 0 0 0 3.52-3.52l1.02-3.54A.66.66 0 0 1 12 1.6Z" />
      <path d="M19.4 2.2c.14 0 .27.09.31.23l.32 1.08c.2.66.72 1.18 1.38 1.38l1.08.32a.32.32 0 0 1 0 .62l-1.08.32c-.66.2-1.18.72-1.38 1.38l-.32 1.08a.32.32 0 0 1-.62 0l-.32-1.08a2.15 2.15 0 0 0-1.38-1.38l-1.08-.32a.32.32 0 0 1 0-.62l1.08-.32c.66-.2 1.18-.72 1.38-1.38l.32-1.08a.32.32 0 0 1 .31-.23ZM5 17.4c.1 0 .2.07.23.18l.25.85c.16.52.57.93 1.09 1.09l.85.25a.25.25 0 0 1 0 .48l-.85.25c-.52.16-.93.57-1.09 1.09l-.25.85a.25.25 0 0 1-.48 0l-.25-.85a1.7 1.7 0 0 0-1.09-1.09l-.85-.25a.25.25 0 0 1 0-.48l.85-.25c.52-.16.93-.57 1.09-1.09l.25-.85A.25.25 0 0 1 5 17.4Z" />
    </svg>
  );
}

export function SearchIcon({ size = 16, ...props }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true" {...props}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.2 4.2" />
    </svg>
  );
}

export function UserIcon({ size = 16, ...props }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 20.2a7.6 7.6 0 0 1 15 0" />
    </svg>
  );
}

export function HeartIcon({ size = 12, ...props }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" {...props}>
      <path
        d="M8 13.6S2.4 9.9 2.4 6.2A3 3 0 0 1 8 4.7 3 3 0 0 1 13.6 6.2C13.6 9.9 8 13.6 8 13.6Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ArrowUpRight({ size = 14, ...props }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M7 17 17 7" />
      <path d="M8 7h9v9" />
    </svg>
  );
}

export function ChevronDown({ size = 16, ...props }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

export function StudioCube({ size = 24, ...props }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}>
      <defs>
        <linearGradient id="gl-cube" x1="4" y1="2" x2="20" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#e8eaef" />
          <stop offset="1" stopColor="#8b8f99" />
        </linearGradient>
      </defs>
      <path d="M12 2.5 21 7v10l-9 4.5L3 17V7l9-4.5Z" fill="url(#gl-cube)" />
      <path d="M12 12 21 7M12 12v9.5M12 12 3 7" stroke="#0a0a0a" strokeWidth="1" strokeOpacity="0.55" />
      <path d="M7.5 9.2 16.5 5" stroke="#fff" strokeOpacity="0.35" strokeWidth="0.8" />
    </svg>
  );
}

export function SocialGlyph({ name, size = 15 }: { name: string; size?: number }) {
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
