import type { ProductOption, ThemeId, ValidityOption } from '../types/license';

export const THEME_OPTIONS: {
  id: ThemeId;
  name: string;
  swatch: string;
  hint: string;
}[] = [
  { id: 'dark', name: 'Obsidian Violet', swatch: '#be26ff', hint: 'Default dark plum' },
  { id: 'black', name: 'Pure Black', swatch: '#18181b', hint: 'OLED monochrome' },
  { id: 'light', name: 'Clean White', swatch: '#f8fafc', hint: 'Crisp slate daylight' },
  { id: 'midnight', name: 'Midnight Cobalt', swatch: '#3b82f6', hint: 'Deep navy blue' },
  { id: 'emerald', name: 'Emerald Matrix', swatch: '#10b981', hint: 'Dark pine green' },
  { id: 'crimson', name: 'Crimson Velvet', swatch: '#f43f5e', hint: 'Dark ruby red' },
  { id: 'amber', name: 'Obsidian Gold', swatch: '#f59e0b', hint: 'Warm amber gold' },
  { id: 'cyber', name: 'Cyber Cyan', swatch: '#06b6d4', hint: 'Slate cyan' },
  { id: 'sakura', name: 'Rose Noir', swatch: '#ec4899', hint: 'Charcoal pink' },
];

export const PRODUCTS: ProductOption[] = [
  {
    id: 'fluorite-ff-ios',
    name: 'Fluorite FF IOS',
    prefix: 'FLFF',
    platform: 'iOS Non-JB / TrollStore',
    priceMultiplier: 150,
  },
  {
    id: 'fluorite-mlbb-ios',
    name: 'Fluorite MLBB IOS',
    prefix: 'FLML',
    platform: 'iOS Non-JB / TrollStore',
    priceMultiplier: 150,
  },
  {
    id: 'fluorite-8bp-ios',
    name: 'Fluorite 8BP IOS',
    prefix: 'FL8B',
    platform: 'iOS Non-JB / TrollStore',
    priceMultiplier: 140,
  },
  {
    id: 'cloud-codm-ios',
    name: 'Cloud CODM IOS',
    prefix: 'CLCD',
    platform: 'iOS 16–18 IPA',
    priceMultiplier: 160,
  },
  {
    id: 'drip-android-apkmod',
    name: 'Drip Android ApkMod',
    prefix: 'DRIP',
    platform: 'Android Non-Root / Root',
    priceMultiplier: 100,
  },
  {
    id: 'drip-proxy-apk',
    name: 'Drip Proxy Apk',
    prefix: 'DRPX',
    platform: 'Android Network Proxy',
    priceMultiplier: 100,
  },
  {
    id: '8ball-ios-gbd',
    name: '8ball IOS GBD',
    prefix: '8BGB',
    platform: 'iOS IPA',
    priceMultiplier: 130,
  },
  {
    id: 'drip-aimkill-pc',
    name: 'Drip Aimkill Pc',
    prefix: 'DRAK',
    platform: 'Windows 10 / 11 x64',
    priceMultiplier: 200,
  },
  {
    id: 'drip-silentaim-pc',
    name: 'Drip SilentAim Pc',
    prefix: 'DRSA',
    platform: 'Windows 10 / 11 x64',
    priceMultiplier: 200,
  },
  {
    id: 'gbox-ios-signer',
    name: 'Gbox IOS Signer',
    prefix: 'GBOX',
    platform: 'iOS Enterprise Signer',
    priceMultiplier: 120,
  },
  {
    id: 'easy-victory-8bp',
    name: 'Easy Victory 8BP',
    prefix: 'EZ8B',
    platform: 'Android / Emulator',
    priceMultiplier: 120,
  },
];

export const VALIDITY_OPTIONS: ValidityOption[] = [
  {
    id: '1d',
    daysLabel: '1 Days',
    durationCode: '1D',
    days: 1,
    baseCents: 100,
  },
  {
    id: '3d',
    daysLabel: '3 Days',
    durationCode: '3D',
    days: 3,
    baseCents: 250,
  },
  {
    id: '7d',
    daysLabel: '7 Days',
    durationCode: '7D',
    days: 7,
    baseCents: 500,
  },
  {
    id: '14d',
    daysLabel: '14 Days',
    durationCode: '14D',
    days: 14,
    baseCents: 850,
  },
  {
    id: '30d',
    daysLabel: '30 Days',
    durationCode: '30D',
    days: 30,
    baseCents: 1500,
  },
  {
    id: 'lifetime',
    daysLabel: 'Lifetime',
    durationCode: 'LT',
    days: null,
    baseCents: 4500,
  },
];

const creditFormatter = new Intl.NumberFormat('en-US');

/** Wallet amounts and prices are shown in credits, never in dollars. */
export function formatCredits(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `${creditFormatter.format(safe)} ${
    Math.abs(safe) === 1 ? 'credit' : 'credits'
  }`;
}

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatInrFromPaise(paise: number): string {
  const safePaise = Number.isFinite(paise) ? Math.round(paise) : 0;
  return inrFormatter.format(safePaise / 100);
}

/**
 * Computes unit cost in integer cents for a product + validity tier.
 * Known test case: Drip Android ApkMod (multiplier 100) + 1 Days (baseCents 100) => 100 credits.
 * Invariant: computeBatchTotalCents(product, validity, q) === computeUnitPriceCents(product, validity) * q for integer q >= 1.
 */
export function computeUnitPriceCents(
  product: ProductOption,
  validity: ValidityOption
): number {
  return Math.round((validity.baseCents * product.priceMultiplier) / 100);
}

export function computeBatchTotalCents(
  product: ProductOption,
  validity: ValidityOption,
  quantity: number
): number {
  const clampedQty = clampQuantity(quantity);
  return computeUnitPriceCents(product, validity) * clampedQty;
}

export function formatValidityDropdownLabel(
  product: ProductOption,
  validity: ValidityOption
): string {
  const unitCents = computeUnitPriceCents(product, validity);
  return `${validity.daysLabel} - ${formatCredits(unitCents)}`;
}

export function clampQuantity(value: number): number {
  if (!Number.isFinite(value) || Number.isNaN(value)) return 1;
  return Math.min(100, Math.max(1, Math.floor(value)));
}

export function formatShortTimestamp(iso: string): string {
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return 'Unknown date';
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(date);
  } catch {
    return 'Unknown date';
  }
}
