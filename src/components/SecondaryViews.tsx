import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  QrCode,
  RotateCcw,
  Upload,
  XCircle,
} from 'lucide-react';
import QRCode from 'qrcode';
import type {
  ActivityLogItem,
  PaymentRequest,
  PaytmInfo,
  ThemeId,
} from '../types/license';
import {
  THEME_OPTIONS,
  formatCredits,
  formatInrFromPaise,
  formatShortTimestamp,
} from '../lib/licenseEngine';
import { Button } from './ui';

const MAX_PROOF_CHARS = 2_400_000;

// Shrinks the screenshot in the browser so the upload stays small.
function fileToCompressedDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the file.'));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error('This file is not an image.'));
      image.onload = () => {
        const maxSide = 1200;
        const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
        const width = Math.max(1, Math.round(image.width * scale));
        const height = Math.max(1, Math.round(image.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext('2d');
        if (!context) {
          reject(new Error('Canvas is not available.'));
          return;
        }
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, width, height);
        context.drawImage(image, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

interface WalletViewProps {
  balanceCents: number;
  keysCount: number;
  logs: ActivityLogItem[];
  payments: PaymentRequest[];
  paytm: PaytmInfo;
  onSubmitPayment: (input: {
    txnId: string;
    amountInr: number;
    proofImage: string;
  }) => Promise<boolean>;
  onBackToGenerator: () => void;
}

export function WalletView({
  balanceCents,
  keysCount,
  logs,
  payments,
  paytm,
  onSubmitPayment,
  onBackToGenerator,
}: WalletViewProps) {
  const [showAllLogs, setShowAllLogs] = useState(false);
  const [showAllPayments, setShowAllPayments] = useState(false);
  const [amountInput, setAmountInput] = useState('');
  const [txnId, setTxnId] = useState('');
  const [proofData, setProofData] = useState('');
  const [proofName, setProofName] = useState('');
  const [proofError, setProofError] = useState('');
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const visibleLogs = showAllLogs ? logs : logs.slice(0, 6);
  const visiblePayments = showAllPayments ? payments : payments.slice(0, 4);

  const parsedAmount = Number.parseFloat(amountInput);
  const amountIsValid =
    Number.isFinite(parsedAmount) && parsedAmount >= 10 && parsedAmount <= 200000;
  const qrAmount = amountIsValid ? parsedAmount.toFixed(2) : '';
  const estimatedCreditCents = amountIsValid
    ? Math.max(1, Math.round((parsedAmount * 100) / paytm.inrPer100Credits))
    : 0;

  useEffect(() => {
    const params = new URLSearchParams();
    params.set('pa', paytm.upiId);
    params.set('pn', paytm.payeeName);
    params.set('cu', 'INR');
    if (qrAmount) params.set('am', qrAmount);
    params.set('tn', 'License Premium Top-up');
    const uri = `upi://pay?${params.toString()}`;
    let cancelled = false;
    void QRCode.toDataURL(uri, {
      width: 360,
      margin: 1,
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [paytm.upiId, paytm.payeeName, qrAmount]);

  const handleProofFile = async (file: File | null) => {
    setProofError('');
    setFormError('');
    setNotice('');
    if (!file) {
      setProofData('');
      setProofName('');
      return;
    }
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) {
      setProofError('Use a PNG, JPG or WebP image.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setProofError('The image is larger than 8 MB.');
      return;
    }
    try {
      const dataUrl = await fileToCompressedDataUrl(file);
      if (dataUrl.length > MAX_PROOF_CHARS) {
        setProofError('The image is still too large. Use a smaller screenshot.');
        return;
      }
      setProofData(dataUrl);
      setProofName(file.name);
    } catch {
      setProofError('Could not read this image. Try another file.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFormError('');
    setNotice('');

    const amount = Number(amountInput);
    if (!Number.isFinite(amount) || amount < 10 || amount > 200000) {
      setFormError('Enter an amount from ₹10 to ₹200000.');
      return;
    }
    if (Math.abs(amount * 100 - Math.round(amount * 100)) > 1e-6) {
      setFormError('Use no more than 2 decimal places.');
      return;
    }
    if (!/^[A-Za-z0-9-]{4,64}$/.test(txnId.trim())) {
      setFormError('Enter a valid transaction ID. Use letters, numbers and dashes.');
      return;
    }
    if (!proofData) {
      setFormError('Add your payment screenshot.');
      return;
    }

    setSubmitting(true);
    const ok = await onSubmitPayment({
      txnId: txnId.trim(),
      amountInr: Math.round(amount * 100) / 100,
      proofImage: proofData,
    });
    setSubmitting(false);
    if (ok) {
      setTxnId('');
      setAmountInput('');
      setProofData('');
      setProofName('');
      setProofError('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      setNotice('Payment proof sent. Wait for admin approval.');
    }
  };

  return (
    <section aria-labelledby="wallet-heading" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1
            id="wallet-heading"
            className="text-xl font-bold tracking-tight text-foreground"
          >
            Wallet
          </h1>
          <p className="mt-0.5 text-sm text-muted">
            Balance, Paytm top-ups and activity
          </p>
        </div>
        <button
          type="button"
          onClick={onBackToGenerator}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-surface-band px-3.5 text-xs font-semibold text-foreground transition-colors duration-150 hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="h-3.5 w-3.5 shrink-0 text-accent-icon" />
          <span>Key Generator</span>
        </button>
      </div>

      {/* Balance Summary */}
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <div>
          <div className="text-xs font-semibold tracking-[0.06em] text-muted uppercase">
            Current Balance
          </div>
          <div className="mt-1 text-3xl font-bold tabular-nums text-foreground">
            {formatCredits(balanceCents)}
          </div>
        </div>
        <div className="text-right">
          <div className="text-xs text-muted">Total Keys Issued</div>
          <div className="mt-0.5 text-base font-bold tabular-nums text-foreground">
            {keysCount}
          </div>
        </div>
      </div>

      {/* Paytm top-up */}
      <div className="rounded-2xl border border-border/70 bg-surface/55 p-4 space-y-4">
        <div className="flex items-center gap-2">
          <QrCode className="h-4 w-4 shrink-0 text-accent-icon" />
          <h2 className="text-sm font-bold text-foreground">Add money with Paytm</h2>
        </div>

        <div className="flex flex-col items-center gap-2 sm:flex-row sm:items-start sm:gap-4">
          <div className="shrink-0 rounded-xl bg-white p-2 ring-1 ring-border/70">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`Paytm payment QR for ${paytm.upiId}`}
                className="h-[168px] w-[168px]"
              />
            ) : (
              <div
                role="status"
                className="flex h-[168px] w-[168px] items-center justify-center text-xs text-slate-500"
              >
                Loading QR code…
              </div>
            )}
          </div>
          <div className="min-w-0 text-center sm:text-left">
            <p className="text-[13px] font-semibold text-foreground">
              Scan with any UPI app
            </p>
            <p className="mt-1 text-xs text-muted">
              Pay to{' '}
              <span className="font-mono text-[11.5px] text-foreground">
                {paytm.upiId}
              </span>
              . The QR shows your amount when you enter it below.
            </p>
            <p className="mt-2 text-xs text-muted">
              Wallet credit uses ₹{paytm.inrPer100Credits} = 100 credits. Your
              credit is added after an admin approves your payment proof.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 border-t border-border/60 pt-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="paytm-amount"
                className="mb-1.5 block text-[11.5px] font-semibold tracking-[0.06em] text-muted uppercase"
              >
                Amount (INR)
              </label>
              <input
                id="paytm-amount"
                name="amount-inr"
                type="number"
                inputMode="decimal"
                min={10}
                max={200000}
                step="0.01"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder="500"
                className="min-h-[44px] w-full rounded-xl border border-border/70 bg-well px-3.5 text-base tabular-nums text-foreground placeholder:text-muted/60 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="paytm-txn"
                className="mb-1.5 block text-[11.5px] font-semibold tracking-[0.06em] text-muted uppercase"
              >
                Transaction ID
              </label>
              <input
                id="paytm-txn"
                name="transaction-id"
                type="text"
                maxLength={64}
                value={txnId}
                onChange={(e) => setTxnId(e.target.value)}
                placeholder="TXN1234567890"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                className="min-h-[44px] w-full rounded-xl border border-border/70 bg-well px-3.5 font-mono text-base text-foreground placeholder:font-sans placeholder:text-muted/60 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:text-[13px]"
              />
            </div>
          </div>

          {amountIsValid && (
            <p className="text-xs text-muted">
              Wallet credit:{' '}
              <span className="font-semibold text-emerald-400 tabular-nums">
                {formatCredits(estimatedCreditCents)}
              </span>{' '}
              for {formatInrFromPaise(parsedAmount * 100)}
            </p>
          )}

          <div>
            <label
              htmlFor="paytm-proof"
              className="mb-1.5 block text-[11.5px] font-semibold tracking-[0.06em] text-muted uppercase"
            >
              Payment screenshot
            </label>
            <input
              ref={fileInputRef}
              id="paytm-proof"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => void handleProofFile(e.target.files?.[0] ?? null)}
              className="block w-full cursor-pointer rounded-xl border border-border/70 bg-well px-3 py-2.5 text-xs text-muted file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-surface-band file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-foreground"
            />
            {proofError && (
              <p role="alert" className="mt-1.5 text-xs text-rose-400">
                {proofError}
              </p>
            )}
            {proofData && (
              <div className="mt-2 flex items-center gap-3">
                <img
                  src={proofData}
                  alt="Payment screenshot preview"
                  className="h-14 w-14 rounded-lg border border-border/70 object-cover"
                />
                <span className="min-w-0 truncate text-xs text-muted" title={proofName || 'screenshot.jpg'}>
                  {proofName || 'screenshot.jpg'}
                </span>
              </div>
            )}
          </div>

          <p
            role="alert"
            className={formError ? 'flex items-start gap-1.5 text-xs text-rose-400' : 'sr-only'}
          >
            {formError ? (
              <>
                <span aria-hidden="true" className="mt-0.5 shrink-0">!</span>
                <span>{formError}</span>
              </>
            ) : null}
          </p>
          <p
            role="status"
            aria-live="polite"
            className={notice ? 'flex items-center gap-1.5 text-xs text-emerald-400' : 'sr-only'}
          >
            {notice ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span>{notice}</span>
              </>
            ) : null}
          </p>

          <button
            type="submit"
            disabled={submitting}
            aria-busy={submitting}
            className="cta-purple-btn flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 text-[12.5px] font-semibold tracking-[0.07em] text-primary-foreground uppercase transition-[transform,filter,box-shadow] duration-150 ease-out active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Upload className="h-4 w-4 shrink-0" />
            <span>{submitting ? 'Sending…' : 'Submit payment proof'}</span>
          </button>
        </form>
      </div>

      {/* Payment requests */}
      {payments.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-bold text-foreground">Payment Requests</h2>
          <div className="divide-y divide-border/55 rounded-2xl border border-border/70 bg-surface/40 px-3.5">
            {visiblePayments.map((payment) => (
              <div
                key={payment.id}
                className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[13px] font-medium text-foreground">
                    {payment.status === 'approved' ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    ) : payment.status === 'rejected' ? (
                      <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                    ) : (
                      <Clock className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                    )}
                    <span className="tabular-nums">
                      {formatInrFromPaise(payment.amountPaise)}
                    </span>
                    <span className="text-xs font-normal text-muted">
                      → {formatCredits(payment.creditCents)}
                    </span>
                  </div>
                  <div
                    className="mt-0.5 truncate font-mono text-[11px] text-muted"
                    title={`Txn ${payment.txnId} · ${formatShortTimestamp(payment.requestedAtIso)}`}
                  >
                    Txn {payment.txnId} · {formatShortTimestamp(payment.requestedAtIso)}
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-[10.5px] font-bold tracking-[0.05em] uppercase ${
                    payment.status === 'approved'
                      ? 'bg-emerald-500/15 text-emerald-400'
                      : payment.status === 'rejected'
                      ? 'bg-rose-500/15 text-rose-400'
                      : 'bg-amber-500/15 text-amber-400'
                  }`}
                >
                  {payment.status}
                </span>
              </div>
            ))}
          </div>
          {payments.length > 4 && (
            <div className="text-center">
              <button
                type="button"
                onClick={() => setShowAllPayments((p) => !p)}
                className="inline-flex min-h-9 items-center rounded-md px-3 text-xs font-semibold text-subtle transition-colors duration-150 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer"
              >
                {showAllPayments
                  ? 'Show fewer requests'
                  : `Show all ${payments.length} requests`}
              </button>
            </div>
          )}
        </div>
      )}

      <div className="space-y-2">
        <h2 className="text-sm font-bold text-foreground">Recent Activity</h2>
        {logs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-surface/40 px-4 py-6 text-center">
            <p className="text-sm font-medium text-foreground">No activity yet</p>
            <p className="mt-1 text-xs text-muted">
              Top up credits or generate a key to see entries here.
            </p>
          </div>
        ) : (
        <div className="divide-y divide-border/55">
          {visibleLogs.map((log) => (
            <div
              key={log.id}
              className="flex items-center justify-between gap-3 py-3 text-sm"
            >
              <div className="min-w-0">
                <div className="truncate font-medium text-foreground" title={log.action}>
                  {log.action}
                </div>
                <div
                  className="truncate text-xs text-muted"
                  title={`${log.detail} · ${formatShortTimestamp(log.timestampIso)}`}
                >
                  {log.detail} · {formatShortTimestamp(log.timestampIso)}
                </div>
              </div>
              {log.amountCents !== null && (
                <span
                  className={`shrink-0 font-semibold tabular-nums text-xs ${
                    log.amountCents >= 0 ? 'text-emerald-400' : 'text-foreground'
                  }`}
                >
                  {log.amountCents >= 0 ? '+' : '-'}
                  {formatCredits(Math.abs(log.amountCents))}
                </span>
              )}
            </div>
          ))}
        </div>
        )}

        {logs.length > 6 && (
          <div className="pt-1 text-center">
            <button
              type="button"
              onClick={() => setShowAllLogs((p) => !p)}
              className="inline-flex min-h-9 items-center rounded-md px-3 text-xs font-semibold text-subtle transition-colors duration-150 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer"
            >
              {showAllLogs
                ? 'Show fewer entries'
                : `Show all ${logs.length} entries`}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

interface SettingsViewProps {
  username: string;
  activeTheme: ThemeId;
  onUpdateUsername: (nextName: string) => void;
  onSelectTheme: (theme: ThemeId) => void;
  onResetPlatform: () => void;
  onBackToGenerator: () => void;
}

export function SettingsView({
  username,
  activeTheme,
  onUpdateUsername,
  onSelectTheme,
  onResetPlatform,
  onBackToGenerator,
}: SettingsViewProps) {
  const [draftName, setDraftName] = useState(username);
  const [confirmingReset, setConfirmingReset] = useState(false);

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateUsername(draftName);
  };

  return (
    <section aria-labelledby="settings-heading" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1
            id="settings-heading"
            className="text-xl font-bold tracking-tight text-foreground"
          >
            Settings
          </h1>
          <p className="mt-0.5 text-sm text-muted">
            Customize appearance theme and header username
          </p>
        </div>
        <button
          type="button"
          onClick={onBackToGenerator}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-surface-band px-3.5 text-xs font-semibold text-foreground transition-colors duration-150 hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="h-3.5 w-3.5 shrink-0 text-accent-icon" />
          <span>Key Generator</span>
        </button>
      </div>

      {/* Appearance Theme Selector (Moved from Header into Settings) */}
      <div className="space-y-3">
        <div>
          <h2 className="text-sm font-bold text-foreground">Color Theme</h2>
          <p className="text-xs text-muted">
            Choose a dark, pure black, white, or accent theme
          </p>
        </div>

        <div
          role="group"
          aria-label="Color theme options"
          className="grid grid-cols-1 gap-2 sm:grid-cols-2"
        >
          {THEME_OPTIONS.map((opt) => {
            const selected = activeTheme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={selected}
                onClick={() => onSelectTheme(opt.id)}
                className={`flex min-h-[52px] items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer ${
                  selected
                    ? 'bg-primary/18 text-foreground ring-2 ring-primary'
                    : 'bg-surface-band text-foreground/90 hover:bg-surface'
                }`}
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="h-5 w-5 shrink-0 rounded-full ring-1 ring-foreground/20"
                    style={{ backgroundColor: opt.swatch }}
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold" title={opt.name}>
                      {opt.name}
                    </span>
                    <span className="block truncate text-[11.5px] text-muted" title={opt.hint}>
                      {opt.hint}
                    </span>
                  </span>
                </span>
                {selected && (
                  <Check className="h-4 w-4 shrink-0 text-accent-icon" strokeWidth={2.5} />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Header Username */}
      <form onSubmit={handleSaveName} className="space-y-2.5 pt-2">
        <label
          htmlFor="settings-username-input"
          className="block text-sm font-bold text-foreground"
        >
          Display Username
        </label>
        <div className="flex flex-wrap gap-2.5">
          <input
            id="settings-username-input"
            name="username"
            type="text"
            autoComplete="username"
            maxLength={24}
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            placeholder="maya_k"
            className="min-h-11 min-w-0 flex-1 rounded-xl border border-border/60 bg-surface-band px-3.5 text-base text-foreground placeholder:text-muted/70 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:text-sm"
          />
          <Button type="submit" tone="primary" className="min-h-11 px-4 text-sm">
            Save username
          </Button>
        </div>
      </form>

      {/* Reset Platform Data */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/55 pt-4">
        <div>
          <div className="text-sm font-semibold text-foreground">
            Clear Workspace Data
          </div>
          <div className="text-xs text-muted">
            Delete your keys, requests and activity. Your balance returns to 0 credits.
            This cannot be undone.
          </div>
        </div>

        {!confirmingReset ? (
          <button
            type="button"
            onClick={() => setConfirmingReset(true)}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-surface-band px-3.5 text-xs font-semibold text-foreground transition-colors duration-150 hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0 text-accent-icon" />
            <span>Clear workspace data</span>
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onResetPlatform();
                setDraftName(username);
                setConfirmingReset(false);
              }}
              className="inline-flex min-h-10 items-center rounded-xl bg-rose-500/20 px-3.5 text-xs font-semibold text-rose-400 transition-colors duration-150 hover:bg-rose-500/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer whitespace-nowrap"
            >
              Clear workspace data
            </button>
            <button
              type="button"
              onClick={() => setConfirmingReset(false)}
              className="inline-flex min-h-10 items-center rounded-xl px-3 text-xs font-medium text-muted transition-colors duration-150 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
