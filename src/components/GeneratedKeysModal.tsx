import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  KeyRound,
  X,
} from 'lucide-react';
import type { LicenseKeyRecord } from '../types/license';
import { formatCredits } from '../lib/licenseEngine';
import { BoltGlyph } from './Icons';

interface GeneratedKeysModalProps {
  open: boolean;
  keys: LicenseKeyRecord[];
  onCopyText: (text: string, label: string) => void;
  onDownloadTxt: () => void;
  onManageKeys: () => void;
  onActivateNow: (
    keys: LicenseKeyRecord[]
  ) => Promise<{ ok: boolean; message: string }>;
  onClose: () => void;
}

export function GeneratedKeysModal({
  open,
  keys,
  onCopyText,
  onDownloadTxt,
  onManageKeys,
  onActivateNow,
  onClose,
}: GeneratedKeysModalProps) {
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);
  const [activating, setActivating] = useState(false);
  const [activationResult, setActivationResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    if (!open) {
      setCopiedId(null);
      setCopiedAll(false);
      setActivating(false);
      setActivationResult(null);
      return;
    }
    closeBtnRef.current?.focus();
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [open, onClose]);

  const totalCostCents = keys.reduce((sum, item) => sum + item.costCents, 0);
  const firstItem = keys[0];

  const handleCopySingle = (item: LicenseKeyRecord) => {
    onCopyText(item.key, item.key);
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 1400);
  };

  const handleActivateNow = async () => {
    if (activating || keys.length === 0) return;
    setActivating(true);
    const result = await onActivateNow(keys);
    setActivating(false);
    setActivationResult(result);
  };

  const handleCopyAll = () => {
    if (keys.length === 0) return;
    onCopyText(
      keys.map((k) => k.key).join('\n'),
      `${keys.length} ${keys.length === 1 ? 'key' : 'keys'}`
    );
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 1500);
  };

  return (
    <AnimatePresence>
      {open && keys.length > 0 && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="generated-keys-modal-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className="fixed inset-0 bg-black/60 backdrop-blur-[4px]"
            onClick={onClose}
            aria-hidden="true"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="glassy-dropdown relative z-10 flex w-full max-w-[400px] max-h-[82dvh] flex-col overflow-hidden rounded-2xl text-foreground"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-foreground/10 px-4.5 pt-4 pb-3.5">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <BoltGlyph className="h-4 w-4 shrink-0 text-accent-icon" />
                  <h2
                    id="generated-keys-modal-title"
                    className="text-[15px] font-bold tracking-[0.06em] text-foreground uppercase"
                  >
                    {keys.length === 1 ? 'KEY GENERATED' : `${keys.length} KEYS GENERATED`}
                  </h2>
                </div>
                {firstItem && (
                  <p className="mt-1 truncate text-xs text-muted">
                    {firstItem.productName} · {firstItem.validityLabel} ·{' '}
                    <span className="tabular-nums text-foreground/85 font-medium">
                      {formatCredits(totalCostCents)}
                    </span>
                  </p>
                )}
              </div>

              <button
                ref={closeBtnRef}
                type="button"
                onClick={onClose}
                aria-label="Close generated keys dialog"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-foreground/[0.07] text-muted transition-colors hover:bg-foreground/[0.14] hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Keys List */}
            <div className="glassy-scroll min-h-0 flex-1 overflow-y-auto px-4.5 py-2">
              <div className="divide-y divide-foreground/10">
                {keys.map((item) => {
                  const isCopied = copiedId === item.id;
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2.5 py-2.5"
                    >
                      <button
                        type="button"
                        onClick={() => handleCopySingle(item)}
                        title="Click to copy key"
                        className="min-w-0 flex-1 text-left font-mono text-[13px] font-medium text-foreground break-all transition-colors hover:text-accent-icon cursor-pointer"
                      >
                        {item.key}
                      </button>

                      <button
                        type="button"
                        aria-label={`Copy key ${item.key}`}
                        onClick={() => handleCopySingle(item)}
                        className="inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-lg bg-foreground/[0.08] px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-foreground/[0.15] cursor-pointer whitespace-nowrap"
                      >
                        {isCopied ? (
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="h-3.5 w-3.5 text-accent-icon" />
                        )}
                        <span>{isCopied ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Actions Footer */}
            <div className="border-t border-foreground/10 px-4.5 py-3.5 space-y-2.5">
              {activationResult && (
                <p
                  role={activationResult.ok ? 'status' : 'alert'}
                  className={`flex items-start gap-2 text-[12.5px] ${
                    activationResult.ok ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {activationResult.ok ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  ) : (
                    <Clock className="mt-0.5 h-4 w-4 shrink-0" />
                  )}
                  <span>{activationResult.message}</span>
                </p>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleActivateNow()}
                  disabled={activating || activationResult?.ok === true}
                  className="cta-purple-btn inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold text-primary-foreground cursor-pointer whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>{activating ? 'Requesting...' : 'Activate Now'}</span>
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-foreground/[0.08] px-3.5 text-xs font-semibold text-foreground transition-colors hover:bg-foreground/[0.15] cursor-pointer whitespace-nowrap"
                >
                  <Clock className="h-3.5 w-3.5 text-accent-icon" />
                  <span>{activationResult ? 'Close' : 'Later'}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyAll}
                  className="inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-foreground/[0.08] px-3 text-xs font-medium text-foreground transition-colors hover:bg-foreground/[0.15] cursor-pointer whitespace-nowrap"
                >
                  {copiedAll ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-accent-icon" />
                  )}
                  <span>{copiedAll ? 'Copied All' : 'Copy All'}</span>
                </button>

                <button
                  type="button"
                  onClick={onDownloadTxt}
                  className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg bg-foreground/[0.08] px-3 text-xs font-medium text-foreground transition-colors hover:bg-foreground/[0.15] cursor-pointer whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5 text-accent-icon" />
                  <span>.TXT</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onManageKeys();
                  }}
                  className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg bg-foreground/[0.08] px-3 text-xs font-medium text-foreground transition-colors hover:bg-foreground/[0.15] cursor-pointer whitespace-nowrap"
                >
                  <KeyRound className="h-3.5 w-3.5 text-accent-icon" />
                  <span>History</span>
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
