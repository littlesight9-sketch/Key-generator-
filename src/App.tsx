import { useEffect, useMemo, useRef, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { PlusCircle } from 'lucide-react';
import type {
  AppView,
  AuthMode,
  LicenseKeyRecord,
  PlatformState,
  PublicUser,
  ThemeId,
} from './types/license';
import {
  PRODUCTS,
  THEME_OPTIONS,
  VALIDITY_OPTIONS,
  clampQuantity,
  computeBatchTotalCents,
  formatCredits,
  formatValidityDropdownLabel,
} from './lib/licenseEngine';
import {
  canAccessView,
  loadCurrentAuth,
  signIn,
  signOut,
  signUp,
  updateUsername,
} from './lib/auth';
import { ApiError, errorMessage } from './lib/api';
import {
  activateKeyByAdmin,
  approveActivationRequest,
  approvePayment,
  deleteKey,
  fetchPlatformState,
  generateCustomKeys,
  generateKeys,
  rejectActivationRequest,
  rejectPayment,
  resetHwid,
  resetWorkspace,
  revokeKey,
  setUserRole,
  submitActivationKey,
  submitPayment,
  updateSettings,
  type ActivationLookupResult,
} from './lib/platformApi';
import { AuthView } from './components/AuthView';
import { CustomSelect } from './components/CustomSelect';
import { GeneratedKeysModal } from './components/GeneratedKeysModal';
import {
  BoltGlyph,
  CodeBracketsGlyph,
  HeartGlyph,
  HourglassGlyph,
  InfinityModsWatermark,
  MenuGlyph,
  MinusGlyph,
  OpenBoxGlyph,
  PlusGlyph,
  PyramidBlocksGlyph,
  WandSparklesGlyph,
} from './components/Icons';
import { ManageKeysView } from './components/ManageKeysView';
import { AdminPanelView } from './components/AdminPanelView';
import { CustomKeysView } from './components/CustomKeysView';
import { NavigationDrawer } from './components/NavigationDrawer';
import { SettingsView, WalletView } from './components/SecondaryViews';
import { VerifyKeyView } from './components/VerifyKeyView';
import { Field, Surface } from './components/ui';

const THEME_STORAGE_KEY = 'license_premium_theme_v1';

function emptyPlatformState(): PlatformState {
  return {
    version: 1,
    username: '',
    balanceCents: 0,
    keys: [],
    requests: [],
    payments: [],
    paytm: { upiId: '', payeeName: '', inrPer100Credits: 83 },
    logs: [],
  };
}

export default function App() {
  const [platform, setPlatform] = useState<PlatformState>(() =>
    emptyPlatformState()
  );
  const [authReady, setAuthReady] = useState(false);
  const busyRef = useRef(false);

  const [theme, setTheme] = useState<ThemeId>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY) as ThemeId | null;
      return THEME_OPTIONS.some((t) => t.id === saved) && saved
        ? saved
        : 'dark';
    } catch {
      return 'dark';
    }
  });

  const [authUser, setAuthUser] = useState<PublicUser | null>(null);
  const [authMode, setAuthMode] = useState<AuthMode>('signin');
  const isAdmin = authUser?.role === 'admin';
  const isSuperReseller =
    authUser?.role === 'super_reseller' || authUser?.role === 'admin';

  const adminOverview = isAdmin ? platform.adminOverview : undefined;
  const adminKeys = adminOverview
    ? adminOverview.keys
    : isAdmin
    ? platform.keys
    : [];
  const adminRequests = adminOverview
    ? adminOverview.requests
    : isAdmin
    ? platform.requests
    : [];
  const adminPayments = adminOverview
    ? adminOverview.payments
    : isAdmin
    ? platform.payments
    : [];
  const adminUsers = adminOverview ? adminOverview.users : [];
  const managedKeys =
    isAdmin && adminOverview ? adminOverview.keys : platform.keys;

  const [activeView, setActiveView] = useState<AppView>('generator');
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Generator form state (defaults: Drip Android ApkMod, 1 Days - 100 credits, Quantity 1)
  const [selectedProductId, setSelectedProductId] = useState<string>(
    'drip-android-apkmod'
  );
  const [selectedValidityId, setSelectedValidityId] = useState<string>(
    VALIDITY_OPTIONS[0].id
  );
  const [quantity, setQuantity] = useState<number>(1);
  const [quantityRaw, setQuantityRaw] = useState<string>('1');

  // Newly generated keys from the most recent submission
  const [recentBatch, setRecentBatch] = useState<LicenseKeyRecord[]>([]);
  const [keysModalOpen, setKeysModalOpen] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string>('');
  const [errorNotice, setErrorNotice] = useState<string>('');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage quota errors in restricted frames
    }
  }, [theme]);

  // Ask the server who is signed in. The session is an HttpOnly cookie.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const current = await loadCurrentAuth();
      if (cancelled) return;
      if (current?.user) {
        try {
          const next = await fetchPlatformState();
          if (cancelled) return;
          setPlatform(next);
          setAuthUser(current.user);
        } catch {
          if (!cancelled) setAuthUser(null);
        }
      }
      if (!cancelled) setAuthReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (authUser && !canAccessView(authUser.role, activeView)) {
      setActiveView('generator');
    }
  }, [authUser, activeView]);

  const clearSignedInState = () => {
    setAuthUser(null);
    setPlatform(emptyPlatformState());
    setDrawerOpen(false);
    setKeysModalOpen(false);
    setRecentBatch([]);
    setActiveView('generator');
    setStatusNotice('');
    setErrorNotice('');
  };

  const runPlatformAction = async <T extends { state: PlatformState }>(
    action: () => Promise<T>
  ): Promise<T | null> => {
    if (busyRef.current) return null;
    busyRef.current = true;
    try {
      const result = await action();
      setPlatform(result.state);
      setErrorNotice('');
      return result;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        clearSignedInState();
        return null;
      }
      setErrorNotice(errorMessage(error));
      return null;
    } finally {
      busyRef.current = false;
    }
  };

  const handleSignIn = async (
    email: string,
    password: string
  ): Promise<{ ok: boolean; message: string }> => {
    const result = await signIn({ email, password });
    if (!result.ok || !result.user) {
      return { ok: false, message: result.message };
    }
    try {
      const next = await fetchPlatformState();
      setPlatform(next);
      setAuthUser(result.user);
      setActiveView('generator');
      setErrorNotice('');
      setStatusNotice('');
      return { ok: true, message: result.message };
    } catch (error) {
      void signOut();
      return { ok: false, message: errorMessage(error) };
    }
  };

  const handleSignUp = async (
    username: string,
    email: string,
    password: string
  ): Promise<{ ok: boolean; message: string }> => {
    const result = await signUp({ username, email, password });
    if (!result.ok || !result.user) {
      return { ok: false, message: result.message };
    }
    try {
      const next = await fetchPlatformState();
      setPlatform(next);
      setAuthUser(result.user);
      setActiveView('generator');
      setErrorNotice('');
      setStatusNotice('');
      return { ok: true, message: result.message };
    } catch (error) {
      void signOut();
      return { ok: false, message: errorMessage(error) };
    }
  };

  const handleSignOut = () => {
    void signOut();
    clearSignedInState();
  };

  const selectedProduct = useMemo(
    () => PRODUCTS.find((p) => p.id === selectedProductId) ?? PRODUCTS[0],
    [selectedProductId]
  );

  const selectedValidity = useMemo(
    () =>
      VALIDITY_OPTIONS.find((v) => v.id === selectedValidityId) ??
      VALIDITY_OPTIONS[0],
    [selectedValidityId]
  );

  const productOptions = useMemo(
    () =>
      PRODUCTS.map((p) => ({
        value: p.id,
        label: p.name,
      })),
    []
  );

  const validityOptions = useMemo(
    () =>
      VALIDITY_OPTIONS.map((v) => ({
        value: v.id,
        label: formatValidityDropdownLabel(selectedProduct, v),
      })),
    [selectedProduct]
  );

  const batchCostCents = useMemo(
    () => computeBatchTotalCents(selectedProduct, selectedValidity, quantity),
    [selectedProduct, selectedValidity, quantity]
  );

  const copyToClipboard = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setStatusNotice(`Copied ${label} to clipboard`);
      setErrorNotice('');
    } catch {
      setErrorNotice('Clipboard permission denied in this browser context.');
    }
  };

  const handleQuantityStep = (delta: number) => {
    setErrorNotice('');
    const next = clampQuantity(quantity + delta);
    setQuantity(next);
    setQuantityRaw(String(next));
  };

  const handleQuantityInputChange = (raw: string) => {
    setErrorNotice('');
    if (raw === '') {
      setQuantityRaw('');
      return;
    }
    const parsed = Number.parseInt(raw, 10);
    if (Number.isNaN(parsed)) return;
    const clamped = clampQuantity(parsed);
    setQuantity(clamped);
    setQuantityRaw(String(clamped));
  };

  const handleQuantityBlur = () => {
    const parsed = Number.parseInt(quantityRaw, 10);
    const safe = clampQuantity(parsed);
    setQuantity(safe);
    setQuantityRaw(String(safe));
  };

  const handleGenerateKeys = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorNotice('');

    const safeQty = clampQuantity(quantity);
    setQuantity(safeQty);
    setQuantityRaw(String(safeQty));

    const result = await runPlatformAction(() =>
      generateKeys({
        productId: selectedProductId,
        validityId: selectedValidityId,
        quantity: safeQty,
      })
    );
    if (!result) return;

    const generated = result.generated;
    const totalCost = generated.reduce((sum, item) => sum + item.costCents, 0);

    setRecentBatch(generated);
    setKeysModalOpen(true);
    setStatusNotice(
      `Generated ${generated.length} ${
        generated.length === 1 ? 'key' : 'keys'
      } (${formatCredits(totalCost)})`
    );
  };

  const handleDownloadRecentBatch = () => {
    if (recentBatch.length === 0) return;
    const content = recentBatch
      .map((k) => `${k.key} | ${k.productName} | ${k.validityLabel}`)
      .join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedProduct.prefix.toLowerCase()}-${selectedValidity.durationCode.toLowerCase()}-keys.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExportAllKeys = () => {
    if (managedKeys.length === 0) return;
    const content = managedKeys
      .map(
        (k) =>
          `${k.key} | ${k.productName} | ${k.validityLabel} | ${k.status.toUpperCase()}`
      )
      .join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `license-premium-all-keys-${managedKeys.length}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setStatusNotice(`Exported ${managedKeys.length} keys to .TXT`);
  };

  const handleResetHwid = async (id: string): Promise<boolean> => {
    const target =
      managedKeys.find((k) => k.id === id) ??
      platform.keys.find((k) => k.id === id);
    const result = await runPlatformAction(() => resetHwid(id));
    if (!result) return false;
    setStatusNotice(`Reset HWID binding for ${target?.key ?? 'license key'}`);
    return true;
  };

  const handleSubmitActivation = async (
    rawKey: string
  ): Promise<ActivationLookupResult> => {
    const result = await submitActivationKey(rawKey);
    if (result.status === 401) {
      clearSignedInState();
      return {
        ...result,
        ok: false,
        message: 'Your session expired. Sign in again.',
      };
    }
    if (result.state) setPlatform(result.state);
    return result;
  };

  const handleApproveRequest = async (requestId: string) => {
    if (!isAdmin) {
      setErrorNotice('Admin access is required for this action.');
      return;
    }
    const request = adminRequests.find((r) => r.id === requestId);
    const result = await runPlatformAction(() =>
      approveActivationRequest(requestId)
    );
    if (result) {
      setStatusNotice(`Activated ${request?.key ?? 'license key'}`);
    }
  };

  const handleRejectRequest = async (requestId: string) => {
    if (!isAdmin) {
      setErrorNotice('Admin access is required for this action.');
      return;
    }
    const request = adminRequests.find((r) => r.id === requestId);
    const result = await runPlatformAction(() =>
      rejectActivationRequest(requestId)
    );
    if (result) {
      setStatusNotice(
        `Declined activation for ${request?.key ?? 'license key'}`
      );
    }
  };

  const handleActivateKey = async (id: string) => {
    if (!isAdmin) {
      setErrorNotice('Admin access is required for this action.');
      return;
    }
    const target = adminKeys.find((k) => k.id === id);
    const result = await runPlatformAction(() => activateKeyByAdmin(id));
    if (result) {
      setStatusNotice(`Activated ${target?.key ?? 'license key'}`);
    }
  };

  const handleRevokeKey = async (id: string) => {
    if (!isAdmin) {
      setErrorNotice('Admin access is required for this action.');
      return;
    }
    const target = managedKeys.find((k) => k.id === id);
    const result = await runPlatformAction(() => revokeKey(id));
    if (result) {
      setStatusNotice(`Revoked ${target?.key ?? 'license key'}`);
    }
  };

  const handleDeleteKey = async (id: string) => {
    if (!isAdmin) {
      setErrorNotice('Admin access is required for this action.');
      return;
    }
    const result = await runPlatformAction(() => deleteKey(id));
    if (!result) return;
    setRecentBatch((prev) => prev.filter((k) => k.id !== id));
    setStatusNotice('Deleted revoked license key');
  };

  const handleGenerateCustomKeys = async (input: {
    productId: string;
    validityId: string;
    keys: string[];
  }): Promise<LicenseKeyRecord[] | null> => {
    const result = await runPlatformAction(() => generateCustomKeys(input));
    if (!result) return null;
    setRecentBatch(result.generated);
    setKeysModalOpen(true);
    setStatusNotice(
      `Generated ${result.generated.length} custom ${
        result.generated.length === 1 ? 'key' : 'keys'
      }`
    );
    return result.generated;
  };

  const handleActivateNow = async (
    batch: LicenseKeyRecord[]
  ): Promise<{ ok: boolean; message: string }> => {
    if (busyRef.current) {
      return { ok: false, message: 'Wait for the current request to finish.' };
    }
    busyRef.current = true;
    try {
      let okCount = 0;
      let lastMessage = '';
      for (const item of batch) {
        const result = await submitActivationKey(item.key);
        if (result.status === 401) {
          clearSignedInState();
          return {
            ok: false,
            message: 'Your session expired. Sign in again.',
          };
        }
        lastMessage = result.message;
        if (result.ok) okCount++;
        if (result.state) setPlatform(result.state);
      }
      if (okCount === batch.length) {
        const message =
          batch.length === 1
            ? 'Activation requested. Waiting for admin approval.'
            : `Activation requested for ${okCount} keys. Waiting for admin approval.`;
        setErrorNotice('');
        setStatusNotice(message);
        return { ok: true, message };
      }
      return {
        ok: false,
        message: lastMessage || 'Could not request activation. Try again.',
      };
    } catch (error) {
      const message = errorMessage(error);
      setErrorNotice(message);
      return { ok: false, message };
    } finally {
      busyRef.current = false;
    }
  };

  const handleUpdateSettings = async (input: {
    upiId: string;
    payeeName: string;
    inrPer100Credits: number;
  }): Promise<boolean> => {
    const result = await runPlatformAction(() => updateSettings(input));
    if (result) {
      setStatusNotice('Platform settings saved');
      return true;
    }
    return false;
  };

  const handleSubmitPayment = async (input: {
    txnId: string;
    amountInr: number;
    proofImage: string;
  }): Promise<boolean> => {
    const result = await runPlatformAction(() => submitPayment(input));
    if (result) {
      setStatusNotice('Payment proof sent. Wait for admin approval.');
      return true;
    }
    return false;
  };

  const handleApprovePayment = async (paymentId: string) => {
    if (!isAdmin) {
      setErrorNotice('Admin access is required for this action.');
      return;
    }
    const target = adminPayments.find((p) => p.id === paymentId);
    const result = await runPlatformAction(() => approvePayment(paymentId));
    if (result) {
      setStatusNotice(
        `Approved payment from ${target?.username ?? 'user'}`
      );
    }
  };

  const handleRejectPayment = async (paymentId: string) => {
    if (!isAdmin) {
      setErrorNotice('Admin access is required for this action.');
      return;
    }
    const target = adminPayments.find((p) => p.id === paymentId);
    const result = await runPlatformAction(() => rejectPayment(paymentId));
    if (result) {
      setStatusNotice(`Rejected payment from ${target?.username ?? 'user'}`);
    }
  };

  const handleSetRole = async (
    userId: string,
    role: 'user' | 'super_reseller'
  ) => {
    if (!isAdmin) {
      setErrorNotice('Admin access is required for this action.');
      return;
    }
    const target = adminUsers.find((u) => u.id === userId);
    const result = await runPlatformAction(() => setUserRole(userId, role));
    if (result) {
      setStatusNotice(
        `${target?.username ?? 'User'} is now ${
          role === 'super_reseller' ? 'a Super Reseller' : 'a User'
        }`
      );
    }
  };

  const handleUpdateUsername = async (nextName: string) => {
    if (!authUser) return;
    const result = await updateUsername(nextName);
    if (!result.ok || !result.user) {
      if (result.status === 401) {
        clearSignedInState();
        return;
      }
      setErrorNotice(result.message);
      return;
    }
    const updatedUser = result.user;
    setAuthUser(updatedUser);
    setPlatform((prev) => ({
      ...prev,
      username: updatedUser.username,
    }));
    setErrorNotice('');
    setStatusNotice(`Updated username to ${updatedUser.username}`);
  };

  const handleResetPlatform = async () => {
    const result = await runPlatformAction(() => resetWorkspace());
    if (!result) return;
    setRecentBatch([]);
    setSelectedProductId('drip-android-apkmod');
    setSelectedValidityId(VALIDITY_OPTIONS[0].id);
    setQuantity(1);
    setQuantityRaw('1');
    setStatusNotice('Workspace data cleared');
  };

  if (!authReady) {
    return (
      <MotionConfig reducedMotion="user">
        <div className="flex min-h-dvh items-center justify-center bg-background px-4 text-sm text-muted">
          Checking your session…
        </div>
      </MotionConfig>
    );
  }

  if (!authUser) {
    return (
      <MotionConfig reducedMotion="user">
        <AuthView
          mode={authMode}
          onModeChange={setAuthMode}
          onSignIn={handleSignIn}
          onSignUp={handleSignUp}
        />
      </MotionConfig>
    );
  }

  const effectiveView: AppView = canAccessView(authUser.role, activeView)
    ? activeView
    : 'generator';

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-dvh flex-col bg-background text-foreground">
        {/* Top Bar: small website logo / username on left, avatar + hamburger menu on right */}
        <header className="w-full border-b border-border/80 bg-header">
          <div className="mx-auto flex h-[48px] max-w-[90rem] items-center justify-between px-3.5 sm:px-5">
            {/* Left: Small Website Logo / Username */}
            <button
              type="button"
              onClick={() => setActiveView('generator')}
              aria-label="Go to Key Generator"
              className="flex items-center gap-2 min-w-0 rounded-lg py-1 pr-2 text-left transition-opacity duration-150 hover:opacity-80 focus-visible:outline-2 focus-visible:outline-primary cursor-pointer"
            >
              <WandSparklesGlyph className="h-[18px] w-[18px] shrink-0 text-accent-icon" />
              <span
                aria-hidden="true"
                className="text-muted/60 text-sm select-none"
              >
                /
              </span>
              <span className="truncate text-[14px] font-semibold text-foreground">
                {authUser.username}
              </span>
            </button>

            {/* Right: Far-right Hamburger menu */}
            <div className="flex items-center">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Open navigation menu"
                className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-lg text-foreground/90 transition-colors duration-150 hover:bg-surface-band hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary cursor-pointer"
              >
                <MenuGlyph className="h-[19px] w-[19px]" />
              </button>
            </div>
          </div>
        </header>

        {/* Main Content: compact card for Key Generator, clean wider borderless canvas for other tabs */}
        <main
          className={`mx-auto w-full flex-1 px-3.5 pt-4 pb-8 sm:pt-6 ${
            effectiveView === 'generator' ? 'max-w-[404px]' : 'max-w-[560px]'
          }`}
        >
          {effectiveView === 'generator' && (
            <Surface className="relative">
              {/* Bright top highlight edge */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-5 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-primary/85 to-transparent"
              />

              {/* Card Header */}
              <div className="card-top-glow rounded-t-[17px] px-4 pt-4 pb-3 text-center">
                <div className="flex items-center justify-center gap-2">
                  <BoltGlyph className="h-4 w-4 shrink-0 text-accent-icon" />
                  <h1 className="text-[15.5px] font-bold tracking-[0.09em] text-foreground uppercase">
                    KEY GENERATOR
                  </h1>
                </div>
                <div
                  aria-hidden="true"
                  className="mx-auto mt-2.5 h-px w-[54%] bg-border/90"
                />
              </div>

              {/* Subtitle Strip */}
              <div className="border-y border-border/90 bg-surface-band/85 px-4 py-2 text-center">
                <p className="text-[12.5px] text-subtle">
                  Generate license keys for your customers
                </p>
              </div>

              {/* Form Body */}
              <form
                onSubmit={handleGenerateKeys}
                className="p-4 sm:p-4.5 space-y-3.5"
              >
                <Field
                  label="PRODUCT TYPE:"
                  htmlFor="product-type-select"
                  icon={<OpenBoxGlyph className="h-[15px] w-[15px]" />}
                >
                  <CustomSelect
                    id="product-type-select"
                    ariaLabel="Product Type"
                    value={selectedProductId}
                    options={productOptions}
                    onChange={setSelectedProductId}
                  />
                </Field>

                <Field
                  label="VALIDITY:"
                  htmlFor="validity-select"
                  icon={<HourglassGlyph className="h-[14px] w-[14px]" />}
                >
                  <CustomSelect
                    id="validity-select"
                    ariaLabel="Validity"
                    value={selectedValidityId}
                    options={validityOptions}
                    onChange={setSelectedValidityId}
                  />
                </Field>

                <Field
                  label="QUANTITY:"
                  htmlFor="quantity-input"
                  icon={<PyramidBlocksGlyph className="h-[15px] w-[15px]" />}
                >
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      aria-label="Decrease quantity"
                      aria-disabled={quantity <= 1}
                      onClick={() => handleQuantityStep(-1)}
                      className="cta-purple-btn inline-flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-[10px] text-primary-foreground transition-[transform,filter,box-shadow] duration-150 ease-out active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer"
                    >
                      <MinusGlyph className="h-3.5 w-3.5" />
                    </button>

                    <input
                      id="quantity-input"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={100}
                      value={quantityRaw}
                      onChange={(e) => handleQuantityInputChange(e.target.value)}
                      onBlur={handleQuantityBlur}
                      className="h-[42px] min-w-0 flex-1 rounded-[10px] border border-well-border bg-well px-3 text-center text-[15px] font-bold tabular-nums text-foreground transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    />

                    <button
                      type="button"
                      aria-label="Increase quantity"
                      aria-disabled={quantity >= 100}
                      onClick={() => handleQuantityStep(1)}
                      className="cta-purple-btn inline-flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-[10px] text-primary-foreground transition-[transform,filter,box-shadow] duration-150 ease-out active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer"
                    >
                      <PlusGlyph className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </Field>

                <button
                  type="submit"
                  title={`Generate ${quantity} ${
                    quantity === 1 ? 'key' : 'keys'
                  } (${formatCredits(batchCostCents)})`}
                  className="cta-purple-btn mt-0.5 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-[10px] px-4 text-[13.5px] font-semibold tracking-[0.08em] text-primary-foreground uppercase transition-[transform,filter,box-shadow] duration-150 ease-out active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer whitespace-nowrap"
                >
                  <BoltGlyph className="h-[15px] w-[15px] shrink-0 text-primary-foreground" />
                  <span>GENERATE KEYS</span>
                </button>

                {errorNotice && (
                  <div
                    role="alert"
                    className="border-t border-border pt-3.5 flex flex-wrap items-center justify-between gap-2 text-xs text-rose-400"
                  >
                    <span>{errorNotice}</span>
                    <button
                      type="button"
                      onClick={() => setActiveView('wallet')}
                      className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-border bg-well px-2.5 font-semibold text-foreground hover:border-primary/50 cursor-pointer whitespace-nowrap"
                    >
                      <PlusCircle className="h-3.5 w-3.5 text-accent-icon" />
                      <span>Add Credit</span>
                    </button>
                  </div>
                )}
              </form>
            </Surface>
          )}

          {effectiveView === 'keys' && (
            <ManageKeysView
              keys={managedKeys}
              isAdmin={isAdmin}
              onCopyText={(txt, lbl) => void copyToClipboard(txt, lbl)}
              onResetHwid={handleResetHwid}
              onRevokeKey={handleRevokeKey}
              onDeleteKey={handleDeleteKey}
              onBackToGenerator={() => setActiveView('generator')}
            />
          )}

          {effectiveView === 'validator' && (
            <VerifyKeyView
              keys={platform.keys}
              requests={platform.requests}
              isAdmin={isAdmin}
              onSubmitActivation={handleSubmitActivation}
              onResetHwid={handleResetHwid}
              onBackToGenerator={() => setActiveView('generator')}
            />
          )}

          {effectiveView === 'custom' && isSuperReseller && (
            <CustomKeysView
              balanceCents={platform.balanceCents}
              onGenerateCustom={handleGenerateCustomKeys}
              onBackToGenerator={() => setActiveView('generator')}
            />
          )}

          {effectiveView === 'admin' && (
            <AdminPanelView
              keys={adminKeys}
              requests={adminRequests}
              payments={adminPayments}
              users={adminUsers}
              paytm={platform.paytm}
              onApproveRequest={handleApproveRequest}
              onRejectRequest={handleRejectRequest}
              onActivateKey={handleActivateKey}
              onApprovePayment={(id) => void handleApprovePayment(id)}
              onRejectPayment={(id) => void handleRejectPayment(id)}
              onSetRole={(id, role) => void handleSetRole(id, role)}
              onUpdateSettings={handleUpdateSettings}
              onBackToGenerator={() => setActiveView('generator')}
            />
          )}

          {effectiveView === 'wallet' && (
            <WalletView
              balanceCents={platform.balanceCents}
              keysCount={platform.keys.length}
              logs={platform.logs}
              payments={platform.payments}
              paytm={platform.paytm}
              onSubmitPayment={handleSubmitPayment}
              onBackToGenerator={() => setActiveView('generator')}
            />
          )}

          {effectiveView === 'settings' && (
            <SettingsView
              username={authUser.username}
              activeTheme={theme}
              onUpdateUsername={handleUpdateUsername}
              onSelectTheme={setTheme}
              onResetPlatform={handleResetPlatform}
              onBackToGenerator={() => setActiveView('generator')}
            />
          )}

          {/* Live status and error regions for the non-generator views */}
          {effectiveView !== 'generator' && (
            <>
              <p
                role="alert"
                className={errorNotice ? 'mt-4 text-center text-xs text-rose-400' : 'sr-only'}
              >
                {errorNotice}
              </p>
              <p
                role="status"
                aria-live="polite"
                className={statusNotice ? 'mt-4 text-center text-xs text-subtle' : 'sr-only'}
              >
                {statusNotice}
              </p>
            </>
          )}

          {/* Footer & INFINITY MODS Watermark on Key Generator & Key History */}
          {(effectiveView === 'generator' || effectiveView === 'keys') && (
            <footer className="mt-4 border-t border-border/65 pt-3 text-center">
              <div className="flex flex-wrap items-center justify-center gap-1.5 text-[11.5px] text-muted">
                <CodeBracketsGlyph className="h-3 w-3.5 shrink-0 text-accent-icon" />
                <span>© 2026 License Premium - Secured Platform</span>
                <HeartGlyph className="h-3 w-3 shrink-0 text-accent-icon" />
              </div>
              <InfinityModsWatermark />
            </footer>
          )}
        </main>

        {/* Bottom Navigation Sheet */}
        <NavigationDrawer
          open={drawerOpen}
          activeView={effectiveView}
          balanceCents={platform.balanceCents}
          totalKeysCount={managedKeys.length}
          pendingRequestsCount={
            (isAdmin ? adminRequests : platform.requests).filter(
              (r) => r.status === 'pending'
            ).length
          }
          pendingPaymentsCount={
            adminPayments.filter((p) => p.status === 'pending').length
          }
          isAdmin={isAdmin}
          isSuperReseller={isSuperReseller}
          userName={authUser.username}
          userEmail={authUser.email}
          onSelectView={setActiveView}
          onExportAll={handleExportAllKeys}
          onSignOut={handleSignOut}
          onClose={() => setDrawerOpen(false)}
        />

        {/* Glassmorphism Generated Keys Dialog */}
        <GeneratedKeysModal
          open={keysModalOpen}
          keys={recentBatch}
          onCopyText={(txt, lbl) => void copyToClipboard(txt, lbl)}
          onDownloadTxt={handleDownloadRecentBatch}
          onManageKeys={() => setActiveView('keys')}
          onActivateNow={handleActivateNow}
          onClose={() => setKeysModalOpen(false)}
        />
      </div>
    </MotionConfig>
  );
}
