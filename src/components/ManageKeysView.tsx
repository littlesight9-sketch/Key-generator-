import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  FileSpreadsheet,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { LicenseKeyRecord, LicenseStatus } from '../types/license';
import { formatCredits, formatShortTimestamp } from '../lib/licenseEngine';

interface ManageKeysViewProps {
  keys: LicenseKeyRecord[];
  onCopyText: (text: string, label: string) => void;
  onResetHwid: (id: string) => void;
  onRevokeKey: (id: string) => void;
  onDeleteKey: (id: string) => void;
  onBackToGenerator: () => void;
  isAdmin: boolean;
}

const rowAction =
  'inline-flex min-h-8 items-center gap-1 rounded-md px-1.5 text-[11.5px] font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer whitespace-nowrap';

export function ManageKeysView({
  keys,
  onCopyText,
  onResetHwid,
  onRevokeKey,
  onDeleteKey,
  onBackToGenerator,
  isAdmin,
}: ManageKeysViewProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | LicenseStatus>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [confirming, setConfirming] = useState<{
    id: string;
    action: 'revoke' | 'delete';
  } | null>(null);

  const counts = useMemo(
    () => ({
      all: keys.length,
      unused: keys.filter((k) => k.status === 'unused').length,
      active: keys.filter((k) => k.status === 'active').length,
      revoked: keys.filter((k) => k.status === 'revoked').length,
    }),
    [keys]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return keys.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.key.toLowerCase().includes(q) ||
        item.productName.toLowerCase().includes(q) ||
        item.validityLabel.toLowerCase().includes(q) ||
        formatShortTimestamp(item.createdAtIso).toLowerCase().includes(q) ||
        Boolean(item.hwid && item.hwid.toLowerCase().includes(q))
      );
    });
  }, [keys, query, statusFilter]);

  const visibleItems = showAll ? filtered : filtered.slice(0, 8);
  const hasFilter = query.trim().length > 0 || statusFilter !== 'all';

  const handleCopySingle = (record: LicenseKeyRecord) => {
    onCopyText(record.key, record.key);
    setCopiedId(record.id);
    setTimeout(() => setCopiedId(null), 1400);
  };

  const clearFilters = () => {
    setQuery('');
    setStatusFilter('all');
  };

  const handleDownloadCsv = () => {
    if (filtered.length === 0) return;
    const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const header = [
      'Key',
      'Product',
      'Price',
      'Days',
      'Status',
      'HWID',
      'Created',
    ].join(',');
    const rows = filtered.map((k) =>
      [
        escapeCsv(k.key),
        escapeCsv(k.productName),
        escapeCsv(formatCredits(k.costCents)),
        escapeCsv(k.days === null ? 'Lifetime' : `${k.days} Days`),
        escapeCsv(k.status.toUpperCase()),
        escapeCsv(k.hwid ?? ''),
        escapeCsv(formatShortTimestamp(k.createdAtIso)),
      ].join(',')
    );
    const csvContent = [header, ...rows].join('\n');
    const blob = new Blob([csvContent], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `key-history-${filtered.length}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const filterTabs: { id: 'all' | LicenseStatus; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: counts.all },
    { id: 'active', label: 'Active', count: counts.active },
    { id: 'unused', label: 'Unused', count: counts.unused },
    { id: 'revoked', label: 'Revoked', count: counts.revoked },
  ];

  return (
    <section aria-labelledby="manage-keys-heading" className="space-y-5">
      {/* Page header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1
            id="manage-keys-heading"
            className="text-[22px] font-bold tracking-tight text-foreground"
          >
            Manage Keys
          </h1>
          <p className="mt-0.5 text-[13px] text-muted">
            Search, copy and control your license keys.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadCsv}
          disabled={filtered.length === 0}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border bg-surface-band px-3 text-xs font-semibold text-foreground transition-colors duration-150 hover:border-primary/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer whitespace-nowrap"
        >
          <FileSpreadsheet className="h-3.5 w-3.5 shrink-0 text-accent-icon" />
          <span>Export CSV</span>
        </button>
      </div>

      {/* Search + filters */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            aria-label="Search keys, products, dates"
            enterKeyHint="search"
            placeholder="Search keys, products, dates…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-border/70 bg-well pr-12 pl-10 text-base text-foreground placeholder:text-muted/70 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:text-[13px]"
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setQuery('')}
              className="absolute top-1/2 right-1 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted transition-colors duration-150 hover:bg-surface-band hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="group"
            aria-label="Filter keys by status"
            className="inline-flex flex-wrap items-center gap-0.5 rounded-lg border border-border/70 bg-surface-band p-0.5"
          >
            {filterTabs.map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setStatusFilter(tab.id)}
                  className={`inline-flex min-h-9 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-surface text-foreground shadow-sm'
                      : 'text-muted hover:text-foreground'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="text-[11px] tabular-nums">
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() =>
              onCopyText(
                filtered.map((k) => k.key).join('\n'),
                `${filtered.length} keys`
              )
            }
            className="inline-flex min-h-9 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-muted transition-colors duration-150 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer whitespace-nowrap"
          >
            <Copy className="h-3.5 w-3.5 shrink-0" />
            <span>Copy all</span>
          </button>
        </div>
      </div>

      {/* Key list */}
      <div className="overflow-hidden rounded-2xl border border-border/70 bg-surface/55">
        {keys.length === 0 ? (
          <div className="px-4 py-10 text-center">
            <p className="text-sm font-medium text-foreground">No keys yet</p>
            <p className="mt-1 text-xs text-muted">
              Keys you generate show up here with their status and device.
            </p>
            <button
              type="button"
              onClick={onBackToGenerator}
              className="mt-4 inline-flex min-h-10 items-center justify-center rounded-lg border border-border bg-surface-band px-3.5 text-xs font-semibold text-foreground transition-colors duration-150 hover:border-primary/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer whitespace-nowrap"
            >
              Go to Key Generator
            </button>
          </div>
        ) : visibleItems.length === 0 ? (
          <div className="px-4 py-10 text-center">
            <p className="text-sm font-medium text-foreground">
              No keys match your filters
            </p>
            <p className="mt-1 text-xs text-muted">
              Change the status filter or clear the search to see your keys.
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="mt-4 inline-flex min-h-10 items-center justify-center rounded-lg border border-border bg-surface-band px-3.5 text-xs font-semibold text-foreground transition-colors duration-150 hover:border-primary/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer whitespace-nowrap"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div className="divide-y divide-border/60">
            {visibleItems.map((record) => {
              const isCopied = copiedId === record.id;
              const confirmingAction =
                confirming && confirming.id === record.id ? confirming.action : null;
              return (
                <div key={record.id} className="space-y-1.5 px-4 py-3.5">
                  {/* Key + copy */}
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => handleCopySingle(record)}
                      title="Click to copy key"
                      className="min-w-0 rounded-sm text-left font-mono text-[13px] leading-snug font-semibold break-all text-foreground transition-colors duration-150 hover:text-accent-icon focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer"
                    >
                      {record.key}
                    </button>
                    <button
                      type="button"
                      aria-label={`Copy key ${record.key}`}
                      onClick={() => handleCopySingle(record)}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted transition-colors duration-150 hover:bg-well hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer"
                    >
                      {isCopied ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>

                  {/* Product + status */}
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <p className="min-w-0 text-[12.5px] text-muted">
                      <span className="font-medium text-foreground/90">
                        {record.productName}
                      </span>
                      <span> · {record.validityLabel} · </span>
                      <span className="tabular-nums">
                        {formatCredits(record.costCents)}
                      </span>
                    </p>
                    <span
                      className={`inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.04em] uppercase ${
                        record.status === 'active'
                          ? 'text-emerald-400'
                          : record.status === 'revoked'
                          ? 'text-rose-400'
                          : 'text-muted'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                          record.status === 'active'
                            ? 'bg-emerald-400'
                            : record.status === 'revoked'
                            ? 'bg-rose-400'
                            : 'bg-muted/70'
                        }`}
                      />
                      {record.status}
                    </span>
                  </div>

                  {/* Meta + actions */}
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 pt-0.5">
                    <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 text-[11.5px] text-muted">
                      <span>{formatShortTimestamp(record.createdAtIso)}</span>
                      {record.hwid && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-[11px] break-all text-foreground/70">
                            {record.hwid}
                          </span>
                        </>
                      )}
                    </div>

                    {confirmingAction ? (
                      <div
                        role="group"
                        aria-label={
                          confirmingAction === 'delete'
                            ? 'Confirm key deletion'
                            : 'Confirm key revocation'
                        }
                        className="flex flex-wrap items-center gap-1"
                      >
                        <span className="text-[11.5px] font-medium text-foreground">
                          {confirmingAction === 'delete'
                            ? 'Delete this key?'
                            : 'Revoke this key?'}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            if (confirmingAction === 'delete') onDeleteKey(record.id);
                            else onRevokeKey(record.id);
                            setConfirming(null);
                          }}
                          className="inline-flex min-h-8 items-center gap-1 rounded-md bg-rose-500/20 px-2 text-[11.5px] font-semibold text-rose-400 transition-colors duration-150 hover:bg-rose-500/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer whitespace-nowrap"
                        >
                          {confirmingAction === 'delete' ? 'Delete key' : 'Revoke key'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirming(null)}
                          className={`${rowAction} text-muted hover:text-foreground`}
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1 text-[11.5px]">
                        {record.hwid && record.status !== 'revoked' && (
                          <button
                            type="button"
                            onClick={() => onResetHwid(record.id)}
                            className={`${rowAction} text-muted hover:text-foreground`}
                          >
                            <RotateCcw className="h-3 w-3 shrink-0" />
                            <span>Reset HWID</span>
                          </button>
                        )}
                        {isAdmin &&
                          (record.status !== 'revoked' ? (
                            <button
                              type="button"
                              onClick={() =>
                                setConfirming({ id: record.id, action: 'revoke' })
                              }
                              className={`${rowAction} text-muted hover:text-rose-400`}
                            >
                              Revoke
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setConfirming({ id: record.id, action: 'delete' })
                              }
                              className={`${rowAction} text-rose-400 hover:bg-rose-500/10`}
                            >
                              <Trash2 className="h-3 w-3 shrink-0" />
                              <span>Delete</span>
                            </button>
                          ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer meta */}
      {filtered.length > 0 && (
        <div className="flex items-center justify-between gap-3 px-0.5 text-[11.5px] text-muted">
        <span>
          Showing {visibleItems.length} of {filtered.length}{' '}
          {filtered.length === 1 ? 'key' : 'keys'}
        </span>
        {filtered.length > 8 && (
          <button
            type="button"
            onClick={() => setShowAll((prev) => !prev)}
            className="inline-flex min-h-9 items-center rounded-md px-2 font-medium text-foreground/80 transition-colors duration-150 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer"
          >
            {showAll ? 'Show fewer' : `Show all ${filtered.length}`}
          </button>
        )}
        </div>
      )}
    </section>
  );
}
