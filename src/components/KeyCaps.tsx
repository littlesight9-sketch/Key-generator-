import { motion, useReducedMotion } from 'motion/react';

interface KeyCapsProps {
  value: string;
  size?: 'sm' | 'md';
  className?: string;
  animate?: boolean;
}

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

// The signature detail: a short license key drawn as physical keycaps.
export function KeyCaps({ value, size = 'md', className = '', animate = false }: KeyCapsProps) {
  const reduce = useReducedMotion();
  const chars = value.split('');
  const sizeClass =
    size === 'sm'
      ? 'h-7 w-7 text-[13px]'
      : 'h-11 w-9 text-lg sm:h-14 sm:w-11 sm:text-xl';
  const cap = 'inline-flex items-center justify-center rounded-lg border border-lp-line-2 bg-lp-surface-3 font-mono font-medium text-lp-text shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_2px_0_rgba(0,0,0,0.45)]';

  return (
    <span
      role="img"
      aria-label={`License key ${chars.join(' ')}`}
      className={`inline-flex gap-1.5 sm:gap-2 ${className}`}
    >
      {chars.map((ch, index) =>
        animate && !reduce ? (
          <motion.span
            key={`${ch}-${index}`}
            aria-hidden="true"
            className={`${sizeClass} ${cap}`}
            initial={{ opacity: 0, y: 8, scale: 0.94 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={{ once: true, amount: 0.6 }}
            transition={{ duration: 0.32, delay: 0.18 + index * 0.06, ease: EASE }}
          >
            {ch}
          </motion.span>
        ) : (
          <span key={`${ch}-${index}`} aria-hidden="true" className={`${sizeClass} ${cap}`}>
            {ch}
          </span>
        )
      )}
    </span>
  );
}
