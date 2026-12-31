export type AppView =
  | 'generator'
  | 'keys'
  | 'validator'
  | 'custom'
  | 'admin'
  | 'wallet'
  | 'settings';

export type UserRole = 'user' | 'super_reseller' | 'admin';

export type AuthMode = 'signin' | 'signup';

export type ThemeId =
  | 'dark'
  | 'black'
  | 'light'
  | 'midnight'
  | 'emerald'
  | 'crimson'
  | 'amber'
  | 'cyber'
  | 'sakura';

export interface ProductOption {
  id: string;
  name: string;
  prefix: string;
  platform: string;
  priceMultiplier: number; // integer percent e.g. 100 = 1.0x
}

export interface ValidityOption {
  id: string;
  daysLabel: string;
  durationCode: string;
  days: number | null; // null = Lifetime
  baseCents: number;
}

export type LicenseStatus = 'unused' | 'active' | 'revoked';

export interface LicenseKeyRecord {
  id: string;
  key: string;
  productId: string;
  productName: string;
  validityId: string;
  validityLabel: string;
  days: number | null;
  costCents: number;
  status: LicenseStatus;
  hwid: string | null;
  createdAtIso: string;
  activatedAtIso: string | null;
}

export type ActivationRequestStatus = 'pending' | 'approved' | 'rejected';

export interface ActivationRequest {
  id: string;
  keyId: string;
  key: string;
  productName: string;
  validityLabel: string;
  status: ActivationRequestStatus;
  requestedAtIso: string;
  resolvedAtIso: string | null;
}

export interface ActivityLogItem {
  id: string;
  action: string;
  detail: string;
  amountCents: number | null; // negative for debit, positive for credit
  timestampIso: string;
}

export interface PublicUser {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  createdAtIso: string;
}

export type PaymentStatus = 'pending' | 'approved' | 'rejected';

export interface PaymentRequest {
  id: string;
  userId: string;
  username: string;
  userEmail: string;
  amountPaise: number;
  creditCents: number;
  txnId: string;
  proofImage: string;
  status: PaymentStatus;
  requestedAtIso: string;
  resolvedAtIso: string | null;
}

export interface PaytmInfo {
  upiId: string;
  payeeName: string;
  // Price in INR for 100 wallet credits.
  inrPer100Credits: number;
}

export interface AdminUserItem {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  createdAtIso: string;
}

export interface AdminOverview {
  keys: LicenseKeyRecord[];
  requests: ActivationRequest[];
  payments: PaymentRequest[];
  users: AdminUserItem[];
}

export interface PlatformState {
  version: number;
  username: string;
  balanceCents: number;
  keys: LicenseKeyRecord[];
  requests: ActivationRequest[];
  payments: PaymentRequest[];
  paytm: PaytmInfo;
  logs: ActivityLogItem[];
  adminOverview?: AdminOverview;
}
