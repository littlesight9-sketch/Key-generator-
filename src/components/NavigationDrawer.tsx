import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Box,
  Download,
  KeyRound,
  LogOut,
  Settings,
  ShieldCheck,
  Sparkles,
  UserCog,
  Wallet,
} from 'lucide-react';
import type { AppView } from '../types/license';

interface NavigationDrawerProps {
  open: boolean;
  activeView: AppView;
  balanceCents: number;
  totalKeysCount: number;
  pendingRequestsCount: number;
  pendingPaymentsCount: number;
  isAdmin: boolean;
  isSuperReseller: boolean;
  userName: string;
  userEmail: string;
  roleLabel?: string;
  onSelectView: (view: AppView) => void;
  onExportAll: () => void;
  onSignOut: () => void;
  onClose: () => void;
}

export function NavigationDrawer({
  open,
  activeView,
  totalKeysCount,
  pendingRequestsCount,
  pendingPaymentsCount,
  isAdmin,
  isSuperReseller,
  userName,
  userEmail,
  onSelectView,
  onExportAll,
  onSignOut,
  onClose,
}: NavigationDrawerProps) {
  const firstItemRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const returnTo =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    firstItemRef.current?.focus();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const panel = panelRef.current;
      if (!panel) return;
      const focusables = Array.from(
        panel.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || !panel.contains(active))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !panel.contains(active))) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('keydown', handleKey);
      returnTo?.focus?.();
    };
  }, [open]);

  const viewItems: {
    id: AppView;
    label: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'generator',
      label: 'Generate',
      icon: <Box className="h-[17px] w-[17px]" strokeWidth={1.9} />,
    },
    {
      id: 'keys',
      label: 'Keys',
      icon: <KeyRound className="h-[17px] w-[17px]" strokeWidth={1.9} />,
    },
    {
      id: 'validator',
      label: 'Verify',
      icon: <ShieldCheck className="h-[17px] w-[17px]" strokeWidth={1.9} />,
    },
    {
      id: 'custom',
      label: 'Custom',
      icon: <Sparkles className="h-[17px] w-[17px]" strokeWidth={1.9} />,
    },
    {
      id: 'admin',
      label: 'Admin',
      icon: <UserCog className="h-[17px] w-[17px]" strokeWidth={1.9} />,
    },
    {
      id: 'wallet',
      label: 'Wallet',
      icon: <Wallet className="h-[17px] w-[17px]" strokeWidth={1.9} />,
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: <Settings className="h-[17px] w-[17px]" strokeWidth={1.9} />,
    },
  ];

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center"
          role="dialog"
          aria-modal="true"
          aria-label="Platform navigation"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
            className="fixed inset-0 bg-black/65"
            onClick={onClose}
            aria-hidden="true"
          />

          <motion.nav
            ref={panelRef}
            aria-label="Main menu"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%', transition: { duration: 0.2, ease: 'easeOut' } }}
            transition={{ type: 'spring', duration: 0.4, bounce: 0 }}
            className="relative z-10 max-h-[88dvh] w-full max-w-[560px] overflow-y-auto overscroll-contain rounded-t-[20px] border-t border-x border-border bg-surface px-3 pt-2.5 pb-6 text-foreground shadow-surface"
          >
            <div
              aria-hidden="true"
              className="mx-auto mb-2.5 h-1 w-9 rounded-full bg-border"
            />

            <div className="mb-2 flex items-center justify-between gap-3 border-b border-border/60 px-3.5 pb-3">
              <div className="min-w-0">
                <p className="truncate text-[13.5px] font-semibold text-foreground" title={userName}>
                  {userName}
                </p>
                <p className="truncate text-[11.5px] text-muted" title={userEmail}>
                  {userEmail}
                </p>
              </div>
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-bold tracking-[0.06em] uppercase ${
                  isAdmin
                    ? 'bg-primary/15 text-accent-icon'
                    : isSuperReseller
                    ? 'bg-emerald-500/15 text-emerald-400'
                    : 'bg-foreground/[0.07] text-muted'
                }`}
              >
                {isAdmin ? 'Admin' : isSuperReseller ? 'Super Reseller' : 'User'}
              </span>
            </div>

            <div className="space-y-0.5">
              {viewItems
                .filter((item) => {
                  if (item.id === 'admin') return isAdmin;
                  if (item.id === 'custom') return isSuperReseller;
                  return true;
                })
                .map((item, idx) => {
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    ref={idx === 0 ? firstItemRef : undefined}
                    type="button"
                    aria-current={active ? 'page' : undefined}
                    onClick={() => {
                      onSelectView(item.id);
                      onClose();
                    }}
                    className={`flex min-h-[42px] w-full items-center justify-between gap-3 rounded-[10px] px-3.5 py-2 text-left text-[14.5px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-foreground/[0.09] font-semibold text-foreground'
                        : 'font-normal text-foreground/90 hover:bg-foreground/[0.05]'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <span
                        className={
                          active ? 'text-foreground' : 'text-muted'
                        }
                      >
                        {item.icon}
                      </span>
                      <span>{item.label}</span>
                      {item.id === 'admin' &&
                        pendingRequestsCount + pendingPaymentsCount > 0 && (
                        <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10.5px] font-bold tabular-nums text-amber-400">
                          {pendingRequestsCount + pendingPaymentsCount}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  onExportAll();
                  onClose();
                }}
                title={totalKeysCount === 0 ? 'Generate a key before you export' : undefined}
                disabled={totalKeysCount === 0}
                className="flex min-h-[42px] w-full items-center justify-between gap-3 rounded-[10px] px-3.5 py-2 text-left text-[14.5px] font-normal text-foreground/90 transition-colors duration-150 hover:bg-foreground/[0.05] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <span className="flex items-center gap-3">
                  <span className="text-muted">
                    <Download
                      className="h-[17px] w-[17px]"
                      strokeWidth={1.9}
                    />
                  </span>
                  <span>Export Keys</span>
                </span>
              </button>
            </div>

            <div className="mt-2 border-t border-border/60 pt-2">
              <button
                type="button"
                onClick={() => {
                  onSignOut();
                  onClose();
                }}
                className="flex min-h-[42px] w-full items-center gap-3 rounded-[10px] px-3.5 py-2 text-left text-[14.5px] font-normal text-foreground/90 transition-colors duration-150 hover:bg-foreground/[0.05] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer whitespace-nowrap"
              >
                <span className="text-muted">
                  <LogOut className="h-[17px] w-[17px]" strokeWidth={1.9} />
                </span>
                <span>Sign out</span>
              </button>
            </div>
          </motion.nav>
        </div>
      )}
    </AnimatePresence>
  );
}
