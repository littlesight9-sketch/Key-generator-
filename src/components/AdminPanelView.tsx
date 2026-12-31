import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  KeyRound,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import type {
  ActivationRequest,
  AdminUserItem,
  LicenseKeyRecord,
  PaymentRequest,
  PaytmInfo,
} from '../types/license';
import {
  formatCredits,
  formatInrFromPaise,
  formatShortTimestamp,
} from '../lib/licenseEngine';
import { Surface } from './ui';

interface AdminPanelViewProps {
  keys: LicenseKeyRecord[];
  requests: ActivationRequest[];
  payments: PaymentRequest[];
  users: AdminUserItem[];
  paytm: PaytmInfo;
  onApproveRequest: (requestId: string) => void;
  onRejectRequest: (requestId: string) => void;
  onActivateKey: (keyId: string) => void;
  onApprovePayment: (paymentId: string) => void;
  onRejectPayment: (paymentId: string) => void;
  onSetRole: (userId: string, role: 'user' | 'super_reseller') => void;
  onUpdateSettings: (input: {
    upiId: string;
    payeeName: string;
    inrPer100Credits: number;
  }) => Promise<boolean>;
  onBackToGenerator: () => void;
}

export function AdminPanelView({
  keys,
  requests,
  payments,
  users,
  paytm,
  onApproveRequest,
  onRejectRequest,
  onActivateKey,
  onApprovePayment,
  onRejectPayment,
  onSetRole,
  onUpdateSettings,
  onBackToGenerator,
}: AdminPanelViewProps) {
  const [showResolved, setShowResolved] = useState(false);
  const [showResolvedPayments, setShowResolvedPayments] = useState(false);
  const [showAllUsers, setShowAllUsers] = useState(false);
  const [previewProof, setPreviewProof] = useState<string | null>(null);
  const closeProofRef = useRef<HTMLButtonElement>(null);

  // Platform settings form (credit price and Paytm QR details).
  const [upiId, setUpiId] = useState(paytm.upiId);
  const [payeeName, setPayeeName] = useState(paytm.payeeName);
  const [rateInput, setRateInput] = useState(String(paytm.inrPer100Credits));
  const [settingsError, setSettingsError] = useState('');
  const [settingsBusy, setSettingsBusy] = useState(false);

  useEffect(() => {
    if (!previewProof) return;
    closeProofRef.current?.focus();
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewProof(null);
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [previewProof]);

  useEffect(() => {
    setUpiId(paytm.upiId);
    setPayeeName(paytm.payeeName);
    setRateInput(String(paytm.inrPer100Credits));
  }, [paytm.upiId, paytm.payeeName, paytm.inrPer100Credits]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (settingsBusy) return;
    setSettingsError('');

    const rate = Number.parseFloat(rateInput);
    if (!Number.isFinite(rate) || rate < 1 || rate > 100000) {
      setSettingsError('Enter a credit price from ₹1 to ₹100000 for 100 credits.');
      return;
    }
    if (!/^[A-Za-z0-9._-]{2,64}@[A-Za-z0-9.-]{2,64}$/.test(upiId.trim())) {
      setSettingsError('Enter a UPI ID like name@paytm.');
      return;
    }
    if (payeeName.trim().length < 2) {
      setSettingsError('Enter a payee name with 2 to 60 characters.');
      return;
    }

    setSettingsBusy(true);
    const ok = await onUpdateSettings({
      upiId: upiId.trim(),
      payeeName: payeeName.trim(),
      inrPer100Credits: Math.round(rate * 100) / 100,
    });
    setSettingsBusy(false);
    if (!ok) {
      setSettingsError('Could not save settings. Check the values and try again.');
    }
  };

  const pending = useMemo(
    () =>
      requests
        .filter((r) => r.status === 'pending')
        .sort((a, b) => b.requestedAtIso.localeCompare(a.requestedAtIso)),
    [requests]
  );

  const resolved = useMemo(
    () =>
      requests
        .filter((r) => r.status !== 'pending')
        .sort((a, b) => (b.resolvedAtIso ?? '').localeCompare(a.resolvedAtIso ?? '')),
    [requests]
  );

  const unusedKeys = useMemo(
    () => keys.filter((k) => k.status === 'unused'),
    [keys]
  );

  const pendingPayments = useMemo(
    () =>
      payments
        .filter((p) => p.status === 'pending')
        .sort((a, b) => b.requestedAtIso.localeCompare(a.requestedAtIso)),
    [payments]
  );

  const resolvedPayments = useMemo(
    () =>
      payments
        .filter((p) => p.status !== 'pending')
        .sort((a, b) =>
          (b.resolvedAtIso ?? '').localeCompare(a.resolvedAtIso ?? '')
        ),
    [payments]
  );

  const activeCount = keys.filter((k) => k.status === 'active').length;
  const visibleResolved = showResolved ? resolved : resolved.slice(0, 4);
  const visibleResolvedPayments = showResolvedPayments
    ? resolvedPayments
    : resolvedPayments.slice(0, 4);
  const visibleUsers = showAllUsers ? users : users.slice(0, 5);

  const renderRequestCard = (req: ActivationRequest) => {
    const isPending = req.status === 'pending';
    return (
      <div
        key={req.id}
        className="rounded-2xl border border-border/70 bg-well/60 p-3.5 space-y-3"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[13.5px] font-semibold text-foreground">
              <KeyRound className="h-3.5 w-3.5 shrink-0 text-accent-icon" />
              <span className="truncate font-mono text-[12.5px]" title={req.key}>{req.key}</span>
            </div>
            <p className="mt-1 text-xs text-muted">
              {req.productName} · {req.validityLabel}
            </p>
          </div>
          <span
            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-bold tracking-[0.06em] uppercase ${
              req.status === 'approved'
                ? 'bg-emerald-500/15 text-emerald-400'
                : req.status === 'rejected'
                ? 'bg-rose-500/15 text-rose-400'
                : 'bg-amber-500/15 text-amber-400'
            }`}
          >
            {req.status === 'approved' ? (
              <CheckCircle2 className="h-3 w-3" />
            ) : req.status === 'rejected' ? (
              <XCircle className="h-3 w-3" />
            ) : (
              <Clock className="h-3 w-3" />
            )}
            {req.status}
          </span>
        </div>

        <div className="flex items-center gap-1.5 text-[11.5px] text-muted">
          <Clock className="h-3 w-3 shrink-0 text-accent-icon" />
          <span>Requested {formatShortTimestamp(req.requestedAtIso)}</span>
          {req.resolvedAtIso && (
            <>
              <span>·</span>
              <span>Resolved {formatShortTimestamp(req.resolvedAtIso)}</span>
            </>
          )}
        </div>

        {isPending && (
          <div className="flex flex-wrap gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => onApproveRequest(req.id)}
              className="cta-purple-btn inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-primary-foreground transition-[transform,filter,box-shadow] duration-150 ease-out active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer whitespace-nowrap"
            >
              <Check className="h-3.5 w-3.5 shrink-0" />
              <span>Activate Key</span>
            </button>
            <button
              type="button"
              onClick={() => onRejectRequest(req.id)}
              className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-border bg-surface-band px-3 text-xs font-semibold text-muted transition-colors duration-150 hover:border-rose-400/50 hover:text-rose-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer whitespace-nowrap"
            >
              <X className="h-3.5 w-3.5 shrink-0" />
              <span>Decline</span>
            </button>
          </div>
        )}
      </div>
    );
  };

  const renderPaymentCard = (payment: PaymentRequest) => {
    const isPending = payment.status === 'pending';
    return (
      <div
        key={payment.id}
        className="rounded-2xl border border-border/70 bg-well/60 p-3.5 space-y-3"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[13.5px] font-semibold text-foreground">
              <Wallet className="h-3.5 w-3.5 shrink-0 text-accent-icon" />
              <span className="truncate" title={payment.username}>{payment.username}</span>
            </div>
            <p className="mt-1 text-xs text-muted">
              <span className="font-semibold tabular-nums text-foreground">
                {formatInrFromPaise(payment.amountPaise)}
              </span>{' '}
              → {formatCredits(payment.creditCents)}
            </p>
            <p
              className="mt-0.5 truncate font-mono text-[11px] text-muted"
              title={`${payment.userEmail} · Txn ${payment.txnId}`}
            >
              {payment.userEmail} · Txn {payment.txnId}
            </p>
          </div>
          <span
            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-bold tracking-[0.06em] uppercase ${
              payment.status === 'approved'
                ? 'bg-emerald-500/15 text-emerald-400'
                : payment.status === 'rejected'
                ? 'bg-rose-500/15 text-rose-400'
                : 'bg-amber-500/15 text-amber-400'
            }`}
          >
            {payment.status === 'approved' ? (
              <CheckCircle2 className="h-3 w-3" />
            ) : payment.status === 'rejected' ? (
              <XCircle className="h-3 w-3" />
            ) : (
              <Clock className="h-3 w-3" />
            )}
            {payment.status}
          </span>
        </div>

        {payment.proofImage && (
          <button
            type="button"
            onClick={() => setPreviewProof(payment.proofImage)}
            aria-label={`View payment screenshot from ${payment.username}`}
            className="block overflow-hidden rounded-xl border border-border/70 transition-opacity hover:opacity-90 cursor-pointer"
          >
            <img
              src={payment.proofImage}
              alt={`Payment screenshot from ${payment.username}`}
              className="h-28 w-[170px] object-cover"
            />
          </button>
        )}

        <div className="flex items-center gap-1.5 text-[11.5px] text-muted">
          <Clock className="h-3 w-3 shrink-0 text-accent-icon" />
          <span>Requested {formatShortTimestamp(payment.requestedAtIso)}</span>
          {payment.resolvedAtIso && (
            <>
              <span>·</span>
              <span>Resolved {formatShortTimestamp(payment.resolvedAtIso)}</span>
            </>
          )}
        </div>

        {isPending && (
          <div className="flex flex-wrap gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => onApprovePayment(payment.id)}
              className="cta-purple-btn inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-primary-foreground transition-[transform,filter,box-shadow] duration-150 ease-out active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer whitespace-nowrap"
            >
              <Check className="h-3.5 w-3.5 shrink-0" />
              <span>Approve Payment</span>
            </button>
            <button
              type="button"
              onClick={() => onRejectPayment(payment.id)}
              className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-border bg-surface-band px-3 text-xs font-semibold text-muted transition-colors duration-150 hover:border-rose-400/50 hover:text-rose-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer whitespace-nowrap"
            >
              <X className="h-3.5 w-3.5 shrink-0" />
              <span>Reject</span>
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <section aria-labelledby="admin-heading" className="space-y-4">
      {/* Header */}
      <Surface className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-5 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-primary/85 to-transparent"
        />
        <div className="card-top-glow px-4 pt-4 pb-3.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-accent-icon">
                <ShieldCheck className="h-[18px] w-[18px]" />
              </span>
              <div className="min-w-0">
                <h1
                  id="admin-heading"
                  className="text-[15px] font-bold tracking-[0.09em] text-foreground uppercase"
                >
                  ADMIN PANEL
                </h1>
                <p className="mt-0.5 text-[12px] text-subtle">
                  Approve activations and Paytm payments
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onBackToGenerator}
              aria-label="Back to Key Generator"
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-surface-band px-3 text-xs font-semibold text-foreground transition-colors duration-150 hover:bg-well focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-accent-icon" />
              <span className="hidden sm:inline">Key Generator</span>
            </button>
          </div>
        </div>
      </Surface>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-2xl border border-border/70 bg-surface/70 px-3.5 py-3">
          <div className="text-[10.5px] font-semibold tracking-[0.07em] text-muted uppercase">
            Key Requests
          </div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-amber-400">
            {pending.length}
          </div>
        </div>
        <div className="rounded-2xl border border-border/70 bg-surface/70 px-3.5 py-3">
          <div className="text-[10.5px] font-semibold tracking-[0.07em] text-muted uppercase">
            Payments
          </div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-amber-400">
            {pendingPayments.length}
          </div>
        </div>
        <div className="rounded-2xl border border-border/70 bg-surface/70 px-3.5 py-3">
          <div className="text-[10.5px] font-semibold tracking-[0.07em] text-muted uppercase">
            Active
          </div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-emerald-400">
            {activeCount}
          </div>
        </div>
        <div className="rounded-2xl border border-border/70 bg-surface/70 px-3.5 py-3">
          <div className="text-[10.5px] font-semibold tracking-[0.07em] text-muted uppercase">
            Total Keys
          </div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-foreground">
            {keys.length}
          </div>
        </div>
      </div>

      {/* Pending requests */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-2 px-0.5">
          <ClipboardList className="h-4 w-4 text-accent-icon" />
          <h2 className="text-sm font-bold text-foreground">
            Activation Requests
          </h2>
          {pending.length > 0 && (
            <span className="ml-auto rounded-full bg-amber-500/15 px-2 py-0.5 text-[10.5px] font-bold text-amber-400">
              {pending.length} waiting
            </span>
          )}
        </div>

        {pending.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-surface/40 px-4 py-8 text-center">
            <CheckCircle2 className="mx-auto h-6 w-6 text-emerald-400" />
            <p className="mt-2 text-sm font-medium text-foreground">
              No pending requests
            </p>
            <p className="mt-1 text-xs text-muted">
              New requests from the Verify tab will appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">{pending.map(renderRequestCard)}</div>
        )}
      </div>

      {/* Payment requests */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-2 px-0.5">
          <Wallet className="h-4 w-4 text-accent-icon" />
          <h2 className="text-sm font-bold text-foreground">
            Payment Requests
          </h2>
          {pendingPayments.length > 0 && (
            <span className="ml-auto rounded-full bg-amber-500/15 px-2 py-0.5 text-[10.5px] font-bold text-amber-400">
              {pendingPayments.length} waiting
            </span>
          )}
        </div>

        {pendingPayments.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-surface/40 px-4 py-6 text-center">
            <CheckCircle2 className="mx-auto h-6 w-6 text-emerald-400" />
            <p className="mt-2 text-sm font-medium text-foreground">
              No pending payments
            </p>
            <p className="mt-1 text-xs text-muted">
              Paytm proof from the Wallet tab will appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {pendingPayments.map(renderPaymentCard)}
          </div>
        )}

        {resolvedPayments.length > 0 && (
          <div className="space-y-2.5 pt-1">
            <div className="flex items-center gap-2 px-0.5">
              <Clock className="h-3.5 w-3.5 text-accent-icon" />
              <h3 className="text-[12.5px] font-bold text-foreground">
                Resolved Payments
              </h3>
            </div>
            <div className="space-y-2.5">
              {visibleResolvedPayments.map(renderPaymentCard)}
            </div>
            {resolvedPayments.length > 4 && (
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => setShowResolvedPayments((p) => !p)}
                  className="inline-flex min-h-9 items-center rounded-md px-3 text-xs font-medium text-muted transition-colors duration-150 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer"
                >
                  {showResolvedPayments
                    ? 'Show fewer payments'
                    : `Show all ${resolvedPayments.length} payments`}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Users and roles */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-2 px-0.5">
          <Users className="h-4 w-4 text-accent-icon" />
          <h2 className="text-sm font-bold text-foreground">Users</h2>
          <span className="ml-auto text-[11px] text-muted">
            {users.length} {users.length === 1 ? 'account' : 'accounts'}
          </span>
        </div>
        <div className="space-y-2">
          {visibleUsers.map((user) => (
            <div
              key={user.id}
              className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-border/70 bg-surface/70 px-3.5 py-3"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-[13px] font-semibold text-foreground" title={user.username}>
                    {user.username}
                  </span>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-bold tracking-[0.05em] uppercase ${
                      user.role === 'admin'
                        ? 'bg-primary/15 text-accent-icon'
                        : user.role === 'super_reseller'
                        ? 'bg-emerald-500/15 text-emerald-400'
                        : 'bg-foreground/[0.07] text-muted'
                    }`}
                  >
                    {user.role === 'super_reseller'
                      ? 'Super Reseller'
                      : user.role}
                  </span>
                </div>
                <div className="mt-0.5 truncate text-[11.5px] text-muted" title={user.email}>
                  {user.email}
                </div>
              </div>
              {user.role !== 'admin' && (
                <button
                  type="button"
                  onClick={() =>
                    onSetRole(
                      user.id,
                      user.role === 'super_reseller' ? 'user' : 'super_reseller'
                    )
                  }
                  className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border border-border bg-well px-3 text-[11.5px] font-semibold text-foreground transition-colors duration-150 hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="h-3 w-3 text-accent-icon" />
                  <span>
                    {user.role === 'super_reseller'
                      ? 'Make User'
                      : 'Make Super Reseller'}
                  </span>
                </button>
              )}
            </div>
          ))}
        </div>
        {users.length > 5 && (
          <div className="text-center">
            <button
              type="button"
              onClick={() => setShowAllUsers((p) => !p)}
              className="inline-flex min-h-9 items-center rounded-md px-3 text-xs font-medium text-muted transition-colors duration-150 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer"
            >
              {showAllUsers ? 'Show fewer users' : `Show all ${users.length} users`}
            </button>
          </div>
        )}
      </div>

      {/* Unused keys quick activate */}
      {unusedKeys.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center gap-2 px-0.5">
            <KeyRound className="h-4 w-4 text-accent-icon" />
            <h2 className="text-sm font-bold text-foreground">Unused Keys</h2>
            <span className="ml-auto text-[11px] text-muted">
              {unusedKeys.length} available
            </span>
          </div>
          <div className="space-y-2">
            {unusedKeys.slice(0, 6).map((key) => (
              <div
                key={key.id}
                className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-border/70 bg-surface/70 px-3.5 py-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate font-mono text-[12px] font-medium text-foreground" title={key.key}>
                    {key.key}
                  </div>
                  <div className="mt-0.5 truncate text-[11.5px] text-muted" title={`${key.productName} · ${key.validityLabel}`}>
                    {key.productName} · {key.validityLabel}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onActivateKey(key.id)}
                  className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border border-border bg-well px-3 text-[11.5px] font-semibold text-foreground transition-colors duration-150 hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer whitespace-nowrap"
                >
                  <Check className="h-3 w-3 text-emerald-400" />
                  <span>Activate</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Resolved history */}
      {resolved.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center gap-2 px-0.5">
            <Clock className="h-4 w-4 text-accent-icon" />
            <h2 className="text-sm font-bold text-foreground">
              Resolved Requests
            </h2>
          </div>
          <div className="space-y-2.5">
            {visibleResolved.map(renderRequestCard)}
          </div>
          {resolved.length > 4 && (
            <div className="text-center">
              <button
                type="button"
                onClick={() => setShowResolved((p) => !p)}
                className="inline-flex min-h-9 items-center rounded-md px-3 text-xs font-medium text-muted transition-colors duration-150 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer"
              >
                {showResolved
                  ? 'Show fewer requests'
                  : `Show all ${resolved.length} requests`}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Platform settings */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-2 px-0.5">
          <Settings className="h-4 w-4 text-accent-icon" />
          <h2 className="text-sm font-bold text-foreground">
            Platform Settings
          </h2>
        </div>
        <form
          onSubmit={(e) => void handleSaveSettings(e)}
          className="rounded-2xl border border-border/70 bg-surface/70 p-3.5 space-y-3"
        >
          <p className="text-[11.5px] text-muted">
            Set the credit price and the Paytm QR details for all users. Wallet
            amounts are shown in credits.
          </p>

          <div>
            <label
              htmlFor="admin-credit-price"
              className="mb-1.5 block text-[11.5px] font-semibold tracking-[0.06em] text-muted uppercase"
            >
              Credit price (INR for 100 credits)
            </label>
            <input
              id="admin-credit-price"
              name="inr-per-100-credits"
              type="number"
              inputMode="decimal"
              min={1}
              max={100000}
              step="0.01"
              value={rateInput}
              onChange={(e) => setRateInput(e.target.value)}
              placeholder="83"
              className="min-h-[44px] w-full rounded-xl border border-border/70 bg-well px-3.5 text-base tabular-nums text-foreground placeholder:text-muted/60 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:text-sm"
            />
            <p className="mt-1 text-[11.5px] text-muted">
              Example: ₹83 for 100 credits means a ₹830 payment gives 1,000
              credits.
            </p>
          </div>

          <div>
            <label
              htmlFor="admin-upi-id"
              className="mb-1.5 block text-[11.5px] font-semibold tracking-[0.06em] text-muted uppercase"
            >
              Paytm UPI ID (QR)
            </label>
            <input
              id="admin-upi-id"
              name="paytm-upi-id"
              type="text"
              maxLength={100}
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              placeholder="name@paytm"
              autoComplete="off"
              spellCheck={false}
              className="min-h-[44px] w-full rounded-xl border border-border/70 bg-well px-3.5 font-mono text-base text-foreground placeholder:font-sans placeholder:text-muted/60 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:text-[13px]"
            />
          </div>

          <div>
            <label
              htmlFor="admin-payee-name"
              className="mb-1.5 block text-[11.5px] font-semibold tracking-[0.06em] text-muted uppercase"
            >
              Payee name
            </label>
            <input
              id="admin-payee-name"
              name="paytm-payee-name"
              type="text"
              maxLength={60}
              value={payeeName}
              onChange={(e) => setPayeeName(e.target.value)}
              placeholder="License Premium"
              autoComplete="off"
              className="min-h-[44px] w-full rounded-xl border border-border/70 bg-well px-3.5 text-base text-foreground placeholder:text-muted/60 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:text-sm"
            />
          </div>

          <p
            role="alert"
            className={settingsError ? 'flex items-start gap-1.5 text-xs text-rose-400' : 'sr-only'}
          >
            {settingsError ? (
              <>
                <span aria-hidden="true" className="mt-0.5 shrink-0">!</span>
                <span>{settingsError}</span>
              </>
            ) : null}
          </p>

          <button
            type="submit"
            disabled={settingsBusy}
            aria-busy={settingsBusy}
            className="cta-purple-btn inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold text-primary-foreground transition-[transform,filter,box-shadow] duration-150 ease-out active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Check className="h-3.5 w-3.5 shrink-0" />
            <span>{settingsBusy ? 'Saving…' : 'Save Settings'}</span>
          </button>
        </form>
      </div>

      {previewProof && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Payment screenshot preview"
        >
          <button
            type="button"
            onClick={() => setPreviewProof(null)}
            aria-label="Close screenshot preview"
            className="fixed inset-0 bg-black/75 cursor-default"
          />
          <div className="relative z-10 max-h-[90dvh] max-w-[92vw] overflow-hidden rounded-2xl border border-border bg-surface p-2">
            <img
              src={previewProof}
              alt="Payment screenshot"
              className="max-h-[78dvh] max-w-full rounded-xl object-contain"
            />
            <button
              ref={closeProofRef}
              type="button"
              onClick={() => setPreviewProof(null)}
              className="mt-2 inline-flex min-h-10 w-full items-center justify-center rounded-lg bg-surface-band text-xs font-semibold text-foreground transition-colors duration-150 hover:bg-well focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer"
            >
              Close preview
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
