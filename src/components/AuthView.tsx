import { useState } from 'react';
import { MotionConfig, motion } from 'motion/react';
import {
  ArrowRightIcon,
  EyeIcon,
  EyeSlashIcon,
  KeyIcon,
  LockIcon,
  ShieldCheckIcon,
  WalletIcon,
  WarningCircleIcon,
} from '@phosphor-icons/react';
import type { AuthMode } from '../types/license';
import { KeyCaps } from './KeyCaps';

interface AuthViewProps {
  mode: AuthMode;
  onModeChange: (mode: AuthMode) => void;
  onSignIn: (email: string, password: string) => Promise<{ ok: boolean; message: string }>;
  onSignUp: (
    username: string,
    email: string,
    password: string
  ) => Promise<{ ok: boolean; message: string }>;
}

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const container = 'mx-auto w-full max-w-[1120px] px-4 sm:px-6';
const inputBase =
  'body-3 min-h-11 w-full rounded-lg border bg-lp-surface-2 px-3 py-2 text-lp-text placeholder:text-lp-text-3 transition-colors duration-150 ease-lp focus:border-lp-accent focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lp-accent';
const labelClass = 'caption-1 mb-2 block text-lp-text-2';
const errorText = 'caption-2 mt-2 flex items-start gap-2 text-lp-danger';

interface FieldErrors {
  username?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

const perks = [
  {
    icon: <KeyIcon size={16} aria-hidden="true" />,
    title: 'Short keys in seconds',
    text: 'Generate batches for any product and validity tier.',
  },
  {
    icon: <ShieldCheckIcon size={16} aria-hidden="true" />,
    title: 'Admin approval on every activation',
    text: 'Every request waits for approval and a device HWID.',
  },
  {
    icon: <WalletIcon size={16} aria-hidden="true" />,
    title: 'Credits and Paytm top ups',
    text: 'One wallet for prices, top ups and activity history.',
  },
];

export function AuthView({
  mode,
  onModeChange,
  onSignIn,
  onSignUp,
}: AuthViewProps) {
  const isSignUp = mode === 'signup';

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);

  const clearFieldError = (field: keyof FieldErrors) => {
    setFieldErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev));
  };

  const switchMode = (next: AuthMode) => {
    if (next === mode) return;
    setError('');
    setFieldErrors({});
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    onModeChange(next);
  };

  const validate = (): FieldErrors => {
    const next: FieldErrors = {};
    if (isSignUp) {
      const name = username.trim();
      if (!name) next.username = 'Enter a username.';
      else if (name.length < 3) next.username = 'Username must be at least 3 characters.';
      else if (name.length > 24) next.username = 'Username must be at most 24 characters.';
    }

    const mail = email.trim();
    if (!mail) next.email = 'Enter your email address.';
    else if (!EMAIL_PATTERN.test(mail)) next.email = 'Enter an email like you@example.com.';

    if (!password) next.password = 'Enter your password.';
    else if (isSignUp) {
      if (password.length < 8) next.password = 'Use at least 8 characters.';
      else if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
        next.password = 'Add at least one letter and one number.';
      }
    }

    if (isSignUp) {
      if (!confirmPassword) next.confirmPassword = 'Type the password again.';
      else if (confirmPassword !== password) next.confirmPassword = 'The passwords do not match.';
    }
    return next;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError('');

    const nextErrors = validate();
    setFieldErrors(nextErrors);
    const firstInvalid = (Object.keys(nextErrors) as (keyof FieldErrors)[])[0];
    if (firstInvalid) {
      document
        .getElementById(`auth-${firstInvalid === 'confirmPassword' ? 'confirm-password' : firstInvalid}`)
        ?.focus();
      return;
    }

    const cleanEmail = email.trim();

    if (isSignUp) {
      setBusy(true);
      const result = await onSignUp(username.trim(), cleanEmail, password);
      setBusy(false);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      // App shows the signed-in view after a successful sign up.
      return;
    }

    setBusy(true);
    const result = await onSignIn(cleanEmail, password);
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
    }
  };

  const trackGlass = (event: React.PointerEvent<HTMLElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty(
      '--lp-mx',
      `${Math.round(((event.clientX - rect.left) / rect.width) * 100)}%`
    );
  };

  const describedBy = (field: keyof FieldErrors, hintId?: string) => {
    const ids: string[] = [];
    if (fieldErrors[field]) ids.push(`auth-${field}-error`);
    if (hintId) ids.push(hintId);
    return ids.length ? ids.join(' ') : undefined;
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="font-lp lp-hero-bg relative isolate flex min-h-dvh flex-col text-lp-text selection:bg-lp-accent/30 selection:text-lp-text">
        <a href="#auth-main" className="lp-skip">
          Skip to content
        </a>
        <div aria-hidden="true" className="lp-grid-bg pointer-events-none absolute inset-0 -z-10" />

        <header className="lp-glass-nav sticky top-0 z-40 border-b border-lp-line">
          <div className={`${container} flex h-16 items-center justify-between gap-4`}>
            <div className="flex items-center gap-2.5 py-1">
              <KeyIcon aria-hidden="true" className="h-5 w-5 shrink-0 text-lp-accent" />
              <span className="title-3 text-lp-text">License Premium</span>
            </div>
            <span className="caption-2 hidden text-lp-text-3 sm:block">
              Secure account access
            </span>
          </div>
        </header>

        <main
          id="auth-main"
          className={`${container} grid flex-1 items-center gap-10 py-10 sm:py-16 lg:grid-cols-[1fr_440px] lg:gap-16`}
        >
          {/* Brand panel, large screens */}
          <aside className="hidden min-w-0 flex-col lg:flex">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: EASE }}
            >
              <p className="caption-3 text-lp-text-3">Secure account access</p>

              <motion.h2
                className="heading-3 mt-4 max-w-[620px] text-lp-text"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.05, ease: EASE }}
              >
                One calm place for every key
                <br />
                and every approval
              </motion.h2>

              <motion.p
                className="body-3 mt-4 max-w-[540px] text-lp-text-2"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.1, ease: EASE }}
              >
                Sign in to generate keys, verify customer devices, approve requests and manage
                your credits.
              </motion.p>

              <motion.ul
                className="mt-8 grid max-w-[480px] gap-4"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.15, ease: EASE }}
              >
                {perks.map((perk) => (
                  <li key={perk.title} className="flex items-start gap-3">
                    <span className="mt-1 shrink-0 text-lp-text-3">{perk.icon}</span>
                    <div className="min-w-0">
                      <p className="title-3 text-lp-text">{perk.title}</p>
                      <p className="body-6 mt-1 text-lp-text-2">{perk.text}</p>
                    </div>
                  </li>
                ))}
              </motion.ul>

              <motion.div
                className="lp-glass mt-8 inline-flex items-center gap-4 rounded-xl py-3 pr-4 pl-3"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.2, ease: EASE }}
                onPointerMove={trackGlass}
              >
                <KeyCaps value="R3TF" size="sm" animate />
                <span className="caption-2 text-lp-text-3">
                  Each approval locks one device HWID
                </span>
              </motion.div>
            </motion.div>
          </aside>

          {/* Form */}
          <motion.section
            aria-labelledby="auth-heading"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE }}
            className="mx-auto w-full max-w-[440px]"
          >
            <div className="lp-glass rounded-2xl p-5 sm:p-6" onPointerMove={trackGlass}>
              <h1 id="auth-heading" className="heading-4 text-lp-text">
                {isSignUp ? 'Create your workspace' : 'Sign in to your workspace'}
              </h1>
              <p className="body-6 mt-2 text-lp-text-2">
                {isSignUp
                  ? 'Start with free demo credits. No card required.'
                  : 'Generate, verify and approve keys from one place.'}
              </p>

              <div
                role="group"
                aria-label="Account mode"
                className="relative mt-6 grid grid-cols-2 rounded-lg border border-lp-line bg-lp-surface-2 p-1"
              >
                <motion.span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-md bg-lp-surface-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_8px_16px_-10px_rgba(0,0,0,0.8)]"
                  initial={false}
                  animate={{ x: isSignUp ? 'calc(100% + 4px)' : '0%' }}
                  transition={{ duration: 0.25, ease: EASE }}
                />
                <button
                  type="button"
                  aria-pressed={!isSignUp}
                  onClick={() => switchMode('signin')}
                  className={`title-4 relative z-10 min-h-9 rounded-md px-3 py-2 transition-colors duration-150 ease-lp focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lp-accent cursor-pointer whitespace-nowrap ${
                    !isSignUp ? 'text-lp-text' : 'text-lp-text-2 hover:text-lp-text'
                  }`}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  aria-pressed={isSignUp}
                  onClick={() => switchMode('signup')}
                  className={`title-4 relative z-10 min-h-9 rounded-md px-3 py-2 transition-colors duration-150 ease-lp focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lp-accent cursor-pointer whitespace-nowrap ${
                    isSignUp ? 'text-lp-text' : 'text-lp-text-2 hover:text-lp-text'
                  }`}
                >
                  Create account
                </button>
              </div>

              <form onSubmit={(e) => void handleSubmit(e)} noValidate className="mt-6 grid gap-4">
                {isSignUp && (
                  <div>
                    <label htmlFor="auth-username" className={labelClass}>
                      Username
                    </label>
                    <input
                      id="auth-username"
                      name="username"
                      type="text"
                      autoComplete="username"
                      maxLength={24}
                      required
                      value={username}
                      onChange={(e) => {
                        setUsername(e.target.value);
                        clearFieldError('username');
                      }}
                      placeholder="maya_k"
                      aria-invalid={fieldErrors.username ? true : undefined}
                      aria-describedby={describedBy('username')}
                      className={`${inputBase} ${
                        fieldErrors.username ? 'border-lp-danger' : 'border-lp-line'
                      }`}
                    />
                    {fieldErrors.username && (
                      <p id="auth-username-error" className={errorText}>
                        <WarningCircleIcon size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
                        {fieldErrors.username}
                      </p>
                    )}
                  </div>
                )}

                <div>
                  <label htmlFor="auth-email" className={labelClass}>
                    Email
                  </label>
                  <input
                    id="auth-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                    maxLength={254}
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      clearFieldError('email');
                    }}
                    placeholder="you@example.com"
                    aria-invalid={fieldErrors.email ? true : undefined}
                    aria-describedby={describedBy('email')}
                    className={`${inputBase} ${
                      fieldErrors.email ? 'border-lp-danger' : 'border-lp-line'
                    }`}
                  />
                  {fieldErrors.email && (
                    <p id="auth-email-error" className={errorText}>
                      <WarningCircleIcon size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
                      {fieldErrors.email}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="auth-password" className={labelClass}>
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="auth-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={isSignUp ? 'new-password' : 'current-password'}
                      maxLength={128}
                      required
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        clearFieldError('password');
                      }}
                      placeholder={isSignUp ? 'premium2026' : 'Your password'}
                      aria-invalid={fieldErrors.password ? true : undefined}
                      aria-describedby={describedBy('password', isSignUp ? 'auth-password-hint' : undefined)}
                      className={`${inputBase} pr-12 ${
                        fieldErrors.password ? 'border-lp-danger' : 'border-lp-line'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showPassword}
                      className="absolute top-1/2 right-1 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-lp-text-3 transition-colors duration-150 ease-lp hover:bg-lp-surface-3 hover:text-lp-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lp-accent cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeSlashIcon size={18} aria-hidden="true" />
                      ) : (
                        <EyeIcon size={18} aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  {fieldErrors.password ? (
                    <p id="auth-password-error" className={errorText}>
                      <WarningCircleIcon size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
                      {fieldErrors.password}
                    </p>
                  ) : (
                    isSignUp && (
                      <p id="auth-password-hint" className="caption-2 mt-2 text-lp-text-3">
                        8 or more characters, with at least one letter and one number.
                      </p>
                    )
                  )}
                </div>

                {isSignUp && (
                  <div>
                    <label htmlFor="auth-confirm-password" className={labelClass}>
                      Confirm password
                    </label>
                    <input
                      id="auth-confirm-password"
                      name="confirm-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      maxLength={128}
                      required
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        clearFieldError('confirmPassword');
                      }}
                      placeholder="Type the password again"
                      aria-invalid={fieldErrors.confirmPassword ? true : undefined}
                      aria-describedby={describedBy('confirmPassword')}
                      className={`${inputBase} ${
                        fieldErrors.confirmPassword ? 'border-lp-danger' : 'border-lp-line'
                      }`}
                    />
                    {fieldErrors.confirmPassword && (
                      <p id="auth-confirmPassword-error" className={errorText}>
                        <WarningCircleIcon size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
                        {fieldErrors.confirmPassword}
                      </p>
                    )}
                  </div>
                )}

                {error && (
                  <p
                    role="alert"
                    className="body-6 flex items-start gap-2 rounded-lg border border-lp-danger bg-lp-surface-2 px-3 py-2 text-lp-danger"
                  >
                    <WarningCircleIcon size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  aria-busy={busy}
                  className="button-md lp-press lp-sheen inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-lp-accent px-4 py-2 text-lp-accent-ink hover:bg-lp-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lp-accent cursor-pointer whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span>
                    {busy
                      ? isSignUp
                        ? 'Creating account…'
                        : 'Signing in…'
                      : isSignUp
                      ? 'Create account'
                      : 'Sign in'}
                  </span>
                  {!busy && <ArrowRightIcon size={16} aria-hidden="true" />}
                </button>
              </form>
            </div>

            <div className="mt-4 flex items-start gap-2.5 px-1">
              <LockIcon
                size={16}
                aria-hidden="true"
                className="mt-0.5 shrink-0 text-lp-text-3"
              />
              <p className="caption-2 text-lp-text-3">
                Passwords are hashed with scrypt. Your session uses an HttpOnly cookie that page
                scripts cannot read. New accounts start with free demo credits. Admin accounts are
                created on the server and never shown on this page.
              </p>
            </div>
          </motion.section>
        </main>

        <footer className={`${container} pb-8`}>
          <div className="caption-2 flex flex-col items-center justify-between gap-2 border-t border-lp-line pt-6 text-lp-text-3 sm:flex-row">
            <p>© 2026 License Premium</p>
            <nav aria-label="Legal" className="flex items-center gap-6">
              <a
                href="/privacy.html"
                className="rounded-sm transition-colors duration-150 ease-lp hover:text-lp-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lp-accent"
              >
                Privacy policy
              </a>
              <a
                href="/terms.html"
                className="rounded-sm transition-colors duration-150 ease-lp hover:text-lp-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lp-accent"
              >
                Terms
              </a>
            </nav>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
