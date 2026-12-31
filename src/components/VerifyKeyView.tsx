import { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  CircleDashed,
  Clock,
  ClipboardPaste,
  RotateCcw,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import type { ActivationRequest, LicenseKeyRecord } from '../types/license';
import type { ActivationLookupResult } from '../lib/platformApi';
import {
  formatCredits,
  formatShortTimestamp,
} from '../lib/licenseEngine';

interface VerifyKeyViewProps {
  keys: LicenseKeyRecord[];
  requests: ActivationRequest[];
  isAdmin: boolean;
  onSubmitActivation: (key: string) => Promise<ActivationLookupResult>;
  onResetHwid: (id: string) => Promise<boolean>;
  onBackToGenerator: () => void;
}

export function VerifyKeyView({
  keys,
  requests,
  isAdmin,
  onSubmitActivation,
  onResetHwid,
  onBackToGenerator,
}: VerifyKeyViewProps) {
  const [inputKey, setInputKey] = useState('');
  const [submittedKey, setSubmittedKey] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(
    null
  );
  // A key can belong to another user. Keep the server lookup result for that case.
  const [lookupKey, setLookupKey] = useState<LicenseKeyRecord | null>(null);
  const [lookupRequest, setLookupRequest] = useState<ActivationRequest | null>(
    null
  );
  const [submitting, setSubmitting] = useState(false);

  const ownKey = submittedKey
    ? keys.find((k) => k.key.toUpperCase() === submittedKey) ?? null
    : null;
  const matched = ownKey ?? lookupKey;

  const ownPending = matched
    ? requests.find((r) => r.keyId === matched.id && r.status === 'pending') ??
      null
    : null;
  const pendingRequest =
    ownPending ??
    (matched && lookupRequest?.keyId === matched.id && lookupRequest.status === 'pending'
      ? lookupRequest
      : null);

  const ownRejected = matched
    ? requests
        .filter((r) => r.keyId === matched.id && r.status === 'rejected')
        .sort((a, b) =>
          (b.resolvedAtIso ?? '').localeCompare(a.resolvedAtIso ?? '')
        )[0] ?? null
    : null;
  const rejectedRequest =
    ownRejected ??
    (matched && lookupRequest?.keyId === matched.id && lookupRequest.status === 'rejected'
      ? lookupRequest
      : null);

  const canResetHwid = Boolean(
    matched && (isAdmin || keys.some((k) => k.id === matched.id))
  );

  const submitKey = async (raw: string) => {
    const cleaned = raw.trim().toUpperCase();
    if (!cleaned) {
      setFeedback({ ok: false, message: 'Paste a license key to verify it.' });
      return;
    }
    if (submitting) return;
    setSubmitting(true);
    setInputKey(cleaned);
    setSubmittedKey(cleaned);
    const result = await onSubmitActivation(cleaned);
    setSubmitting(false);
    setLookupKey(result.key ?? null);
    setLookupRequest(result.request ?? null);
    setFeedback({ ok: result.ok, message: result.message });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitKey(inputKey);
  };

  const handleResetForLookup = async (id: string) => {
    const ok = await onResetHwid(id);
    if (!ok) return;
    setLookupKey((prev) =>
      prev && prev.id === id
        ? { ...prev, hwid: null, status: 'unused', activatedAtIso: null }
        : prev
    );
    setLookupRequest((prev) =>
      prev && prev.keyId === id && prev.status === 'pending' ? null : prev
    );
  };

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text.trim()) {
        setInputKey(text.trim().toUpperCase());
        setFeedback(null);
      }
    } catch {
      setFeedback({
        ok: false,
        message: 'Clipboard access is blocked. Paste the key manually.',
      });
    }
  };

  const recentKeys = keys.slice(0, 3);

  return (
    <section aria-labelledby="validator-heading" className="space-y-5">
      {/* Page header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1
            id="validator-heading"
            className="text-[22px] font-bold tracking-tight text-foreground"
          >
            Verify Key
          </h1>
          <p className="mt-0.5 text-[13px] text-muted">
            Paste a key to activate it or check its status.
          </p>
        </div>
        <button
          type="button"
          onClick={onBackToGenerator}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border bg-surface-band px-3 text-xs font-semibold text-foreground transition-colors duration-150 hover:border-primary/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="h-3.5 w-3.5 shrink-0 text-accent-icon" />
          <span>Key Generator</span>
        </button>
      </div>

      {/* Key form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-border/70 bg-surface/55 p-4 space-y-3"
      >
        <label
          htmlFor="validator-key-input"
          className="block text-[12.5px] font-medium text-muted"
        >
          License key
        </label>

        <div className="relative">
          <input
            id="validator-key-input"
            name="license-key"
            type="text"
            value={inputKey}
            onChange={(e) => setInputKey(e.target.value.toUpperCase())}
            placeholder="R3TF"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            className="min-h-[48px] w-full rounded-xl border border-border/70 bg-well pr-[86px] pl-4 font-mono text-base tracking-wide text-foreground placeholder:text-muted/60 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:text-[13px]"
          />
          <button
            type="button"
            onClick={() => void handlePaste()}
            className="absolute top-1/2 right-1.5 inline-flex h-9 -translate-y-1/2 items-center gap-1 rounded-lg px-2.5 text-[11.5px] font-semibold text-muted transition-colors duration-150 hover:bg-surface-band hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer"
          >
            <ClipboardPaste className="h-3.5 w-3.5 shrink-0" />
            <span>Paste</span>
          </button>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="cta-purple-btn flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-4 text-[13px] font-semibold tracking-[0.08em] text-primary-foreground uppercase transition-[transform,filter,box-shadow] duration-150 ease-out active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span>{submitting ? 'Checking…' : 'Verify Key'}</span>
        </button>

        {recentKeys.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-border/60 pt-3">
            <span className="text-[11.5px] text-muted">Recent keys</span>
            {recentKeys.map((k) => (
              <button
                key={k.id}
                type="button"
                onClick={() => void submitKey(k.key)}
                className="inline-flex min-h-8 items-center rounded-md px-1 font-mono text-[11.5px] font-medium text-foreground/75 underline-offset-2 transition-colors duration-150 hover:text-accent-icon hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer"
              >
                {k.key}
              </button>
            ))}
          </div>
        )}
      </form>

      {/* Inline feedback */}
      {feedback && !feedback.ok && (
        <p
          role="alert"
          className="flex items-start gap-2 px-0.5 text-[12.5px] text-rose-400"
        >
          <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{feedback.message}</span>
        </p>
      )}

      {/* Result */}
      {submittedKey && (
        <div>
          {!matched ? (
            <div className="rounded-2xl border border-rose-500/25 bg-rose-500/[0.06] px-4 py-3.5">
              <p className="text-[13.5px] font-semibold text-rose-400">
                Key not found
              </p>
              <p className="mt-1 text-[12.5px] text-muted">
                Check the key for typos or generate a new key in the Key
                Generator.
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-border/70 bg-surface/55">
              {/* Status line */}
              <div className="flex items-start gap-2.5 px-4 pt-4 pb-3.5">
                {matched.status === 'active' && (
                  <CheckCircle2 className="mt-0.5 h-[18px] w-[18px] shrink-0 text-emerald-400" />
                )}
                {matched.status === 'unused' && pendingRequest && (
                  <Clock className="mt-0.5 h-[18px] w-[18px] shrink-0 text-amber-400" />
                )}
                {matched.status === 'unused' && !pendingRequest && (
                  <CircleDashed className="mt-0.5 h-[18px] w-[18px] shrink-0 text-muted" />
                )}
                {matched.status === 'revoked' && (
                  <ShieldAlert className="mt-0.5 h-[18px] w-[18px] shrink-0 text-rose-400" />
                )}

                <div className="min-w-0">
                  <p
                    className={`text-[14px] font-bold leading-tight ${
                      matched.status === 'active'
                        ? 'text-emerald-400'
                        : matched.status === 'revoked'
                        ? 'text-rose-400'
                        : matched.status === 'unused' && pendingRequest
                        ? 'text-amber-400'
                        : 'text-foreground'
                    }`}
                  >
                    {matched.status === 'active'
                      ? 'Key is active'
                      : matched.status === 'revoked'
                      ? 'Key revoked'
                      : matched.status === 'unused' && pendingRequest
                      ? 'Pending admin approval'
                      : 'Not activated yet'}
                  </p>
                  <p className="mt-0.5 text-[12.5px] text-muted">
                    {matched.status === 'active'
                      ? 'This license is approved and active.'
                      : matched.status === 'revoked'
                      ? 'This key was revoked by the admin and cannot be activated.'
                      : matched.status === 'unused' && pendingRequest
                      ? `Requested ${formatShortTimestamp(
                          pendingRequest.requestedAtIso
                        )}. The admin will activate your key.`
                      : rejectedRequest
                      ? 'Your last request was declined. Submit the key again to request activation.'
                      : 'Submit this key to send an activation request to the admin.'}
                  </p>
                </div>
              </div>

              {/* Details */}
              <div className="border-t border-border/60 px-4">
                <div className="flex items-center justify-between gap-4 border-b border-border/50 py-2.5 text-[12.5px]">
                  <span className="shrink-0 text-muted">Product</span>
                  <span className="text-right font-medium text-foreground">
                    {matched.productName}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4 border-b border-border/50 py-2.5 text-[12.5px]">
                  <span className="shrink-0 text-muted">Validity</span>
                  <span className="text-right font-medium text-foreground">
                    {matched.validityLabel} · {formatCredits(matched.costCents)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4 border-b border-border/50 py-2.5 text-[12.5px]">
                  <span className="shrink-0 text-muted">Device HWID</span>
                  <span className="break-all text-right font-mono text-[11.5px] text-foreground">
                    {matched.hwid ?? 'Unbound'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4 py-2.5 text-[12.5px]">
                  <span className="shrink-0 text-muted">
                    {matched.status === 'active' ? 'Activated on' : 'Issued on'}
                  </span>
                  <span className="text-right text-foreground">
                    {formatShortTimestamp(
                      matched.status === 'active' && matched.activatedAtIso
                        ? matched.activatedAtIso
                        : matched.createdAtIso
                    )}
                  </span>
                </div>
              </div>

              {canResetHwid && matched.hwid && matched.status !== 'revoked' && (
                <div className="border-t border-border/60 p-3">
                  <button
                    type="button"
                    onClick={() => void handleResetForLookup(matched.id)}
                    className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-surface-band px-4 text-xs font-semibold text-foreground transition-colors duration-150 hover:bg-well focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="h-3.5 w-3.5 text-accent-icon" />
                    <span>Reset HWID Lock</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
