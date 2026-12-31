import { useMemo, useRef, useState } from 'react';
import { ArrowLeft, Sparkles } from 'lucide-react';
import type { LicenseKeyRecord } from '../types/license';
import {
  PRODUCTS,
  VALIDITY_OPTIONS,
  computeUnitPriceCents,
  formatCredits,
  formatValidityDropdownLabel,
} from '../lib/licenseEngine';
import { CustomSelect } from './CustomSelect';
import { BoltGlyph, HourglassGlyph, OpenBoxGlyph } from './Icons';
import { Field, Surface } from './ui';

const MAX_KEYS = 10;

interface CustomKeysViewProps {
  balanceCents: number;
  onGenerateCustom: (input: {
    productId: string;
    validityId: string;
    keys: string[];
  }) => Promise<LicenseKeyRecord[] | null>;
  onBackToGenerator: () => void;
}

export function CustomKeysView({
  balanceCents,
  onGenerateCustom,
  onBackToGenerator,
}: CustomKeysViewProps) {
  const [productId, setProductId] = useState(PRODUCTS[0].id);
  const [validityId, setValidityId] = useState(VALIDITY_OPTIONS[0].id);
  const [rawKeys, setRawKeys] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const keysInputRef = useRef<HTMLTextAreaElement>(null);
  const errorId = 'custom-keys-error';

  const product = useMemo(
    () => PRODUCTS.find((item) => item.id === productId) ?? PRODUCTS[0],
    [productId]
  );
  const validity = useMemo(
    () => VALIDITY_OPTIONS.find((item) => item.id === validityId) ?? VALIDITY_OPTIONS[0],
    [validityId]
  );

  const productOptions = useMemo(
    () => PRODUCTS.map((item) => ({ value: item.id, label: item.name })),
    []
  );
  const validityOptions = useMemo(
    () =>
      VALIDITY_OPTIONS.map((item) => ({
        value: item.id,
        label: formatValidityDropdownLabel(product, item),
      })),
    [product]
  );

  const keys = useMemo(
    () =>
      rawKeys
        .split(/[\n,]+/)
        .map((value) => value.trim().toUpperCase())
        .filter(Boolean),
    [rawKeys]
  );

  const unitCents = computeUnitPriceCents(product, validity);
  const totalCents = unitCents * Math.max(keys.length, 1);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError('');

    if (keys.length < 1) {
      setError('Enter at least one custom key.');
      keysInputRef.current?.focus();
      return;
    }
    if (keys.length > MAX_KEYS) {
      setError(`Remove keys until ${MAX_KEYS} or fewer remain.`);
      keysInputRef.current?.focus();
      return;
    }
    const invalid = keys.find((key) => !/^[A-Z0-9-]{4,64}$/.test(key));
    if (invalid) {
      setError(
        `"${invalid}" is not a valid key. Use 4 to 64 letters, numbers and dashes.`
      );
      keysInputRef.current?.focus();
      return;
    }
    if (new Set(keys).size !== keys.length) {
      setError('Remove the duplicate keys. Each key must be different.');
      keysInputRef.current?.focus();
      return;
    }

    setBusy(true);
    const generated = await onGenerateCustom({
      productId,
      validityId,
      keys,
    });
    setBusy(false);
    if (generated) {
      setRawKeys('');
    }
  };

  return (
    <section aria-labelledby="custom-keys-heading" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1
            id="custom-keys-heading"
            className="text-[22px] font-bold tracking-tight text-foreground"
          >
            Custom Keys
          </h1>
          <p className="mt-0.5 text-[13px] text-muted">
            Super reseller: create keys with your own value.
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

      <Surface className="relative">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-5 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-primary/85 to-transparent"
        />
        <div className="card-top-glow rounded-t-[17px] px-4 pt-4 pb-3 text-center">
          <div className="flex items-center justify-center gap-2">
            <Sparkles className="h-4 w-4 shrink-0 text-accent-icon" />
            <h2 className="text-[15px] font-bold tracking-[0.09em] text-foreground uppercase">
              Create custom keys
            </h2>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3.5">
          <Field
            label="Product type"
            htmlFor="custom-product-select"
            icon={<OpenBoxGlyph className="h-[15px] w-[15px]" />}
          >
            <CustomSelect
              id="custom-product-select"
              ariaLabel="Product Type"
              value={productId}
              options={productOptions}
              onChange={setProductId}
            />
          </Field>

          <Field
            label="Validity"
            htmlFor="custom-validity-select"
            icon={<HourglassGlyph className="h-[14px] w-[14px]" />}
          >
            <CustomSelect
              id="custom-validity-select"
              ariaLabel="Validity"
              value={validityId}
              options={validityOptions}
              onChange={setValidityId}
            />
          </Field>

          <div>
            <label
              htmlFor="custom-keys-input"
              className="mb-1.5 flex items-center gap-1.5 text-[11.5px] font-semibold tracking-[0.08em] text-muted uppercase select-none"
            >
              <BoltGlyph className="h-[14px] w-[14px] shrink-0 text-accent-icon" />
              <span>Custom keys</span>
            </label>
            <textarea
              ref={keysInputRef}
              id="custom-keys-input"
              name="custom-keys"
              value={rawKeys}
              onChange={(e) => {
                setRawKeys(e.target.value.toUpperCase());
                if (error) setError('');
              }}
              rows={4}
              placeholder={'MYKEY-2026-VIP\nSUPER-RESELLER-001'}
              spellCheck={false}
              autoCapitalize="characters"
              autoComplete="off"
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `custom-keys-hint ${errorId}` : 'custom-keys-hint'}
              className="min-h-24 w-full resize-y rounded-[10px] border border-well-border bg-well px-3.5 py-2.5 font-mono text-base leading-relaxed text-foreground placeholder:text-muted/60 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:text-[13px]"
            />
            <p id="custom-keys-hint" className="mt-1.5 text-[11.5px] text-muted">
              One key per line, up to {MAX_KEYS}. Use 4 to 64 letters, numbers
              and dashes. Each key is changed to uppercase.
            </p>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-[10px] border border-border/70 bg-well px-3.5 py-2.5 text-[12px]">
            <span className="text-muted">
              {keys.length} {keys.length === 1 ? 'key' : 'keys'} ·{' '}
              {formatCredits(unitCents)} each
            </span>
            <span className="font-semibold tabular-nums text-foreground">
              {formatCredits(totalCents)}
            </span>
          </div>
          <p className="-mt-1 text-[11.5px] text-muted">
            Wallet balance: {formatCredits(balanceCents)}
          </p>

          {error && (
            <p id={errorId} role="alert" className="flex items-start gap-1.5 text-xs text-rose-400">
              <span aria-hidden="true" className="mt-0.5 shrink-0">!</span>
              <span>{error}</span>
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="cta-purple-btn flex min-h-[46px] w-full items-center justify-center gap-2 rounded-[10px] px-4 text-[13.5px] font-semibold tracking-[0.08em] text-primary-foreground uppercase transition-[transform,filter,box-shadow] duration-150 ease-out active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Sparkles className="h-[15px] w-[15px] shrink-0" />
            <span>{busy ? 'Generating…' : 'Generate custom keys'}</span>
          </button>
        </form>
      </Surface>
    </section>
  );
}
