export interface ApiEnvelope {
  message?: string
  code?: string
  details?: Record<string, unknown>
  errors?: Record<string, string[]>
}

export interface Account {
  id: string
  name: string
  number: string
  type: 'current' | 'savings' | 'fixed' | string
  currency: 'NGN' | string
  status: 'active' | 'frozen' | 'closed' | string
  isPrimary: boolean
  interestBps: number
  openedAt: string | null
  availableBalanceMinor: number
  ledgerBalanceMinor: number
  pendingHoldsMinor: number
  pendingIncomingMinor: number
}

export interface AccountTotals {
  availableBalanceMinor: number
  ledgerBalanceMinor: number
  pendingHoldsMinor: number
  currency: string
}

export interface AccountsResponse {
  accounts: Account[]
  totals: AccountTotals
}

export interface Transaction {
  id: string
  accountId: string | null
  transferId: string | null
  type: string
  direction: 'credit' | 'debit'
  status: 'pending' | 'posted' | 'failed' | 'reversed' | string
  amountMinor: number
  feeMinor: number
  currency: string
  description: string
  counterpartyName: string | null
  counterpartyAccountNumber: string | null
  category: string | null
  channel: string | null
  reference: string
  balanceAfterMinor: number | null
  occurredAt: string
  settledAt: string | null
  metadata: Record<string, unknown> | null
}

export interface TransactionsResponse {
  data: Transaction[]
  meta: {
    page: number
    perPage: number
    total: number
    lastPage: number
    hasMore: boolean
  }
  summary: {
    creditsMinor: number
    debitsMinor: number
    count: number
    from: string | null
    to: string | null
  }
  balance: {
    available_balance_minor: number
    ledger_balance_minor: number
    pending_holds_minor: number
    pending_incoming_minor: number
    currency: string
  }
}

export interface User {
  id: string
  name: string
  email: string
  phone: string | null
  initials: string
  avatarColor: string
  kycStatus: string
  kycTier: number
  twoFactorEnabled: boolean
  dateOfBirth: string | null
  address: string | null
  city: string | null
  state: string | null
  settings: {
    timezone: string
    notifications: Record<string, boolean>
  }
  createdAt: string
  lastLoginAt: string | null
}

export interface Tokens {
  accessToken: string
  accessTokenExpiresAt: string
  refreshToken: string
  refreshTokenExpiresAt: string
  deviceId: string | null
}

export interface SignInResponse {
  twoFactorRequired: boolean
  challengeToken?: string
  expiresInSeconds?: number
  hint?: string | null
  user?: User
  tokens?: Tokens
}

export interface Beneficiary {
  id: string
  name: string
  bankName: string
  bankCode: string
  accountNumber: string
  nickname: string | null
  status: string
  coolingOffUntil: string | null
  coolingOffActive: boolean
  createdAt: string
}

export interface Bank {
  code: string
  name: string
}

export interface TransferEvent {
  state: string
  meta: Record<string, unknown> | null
  createdAt: string
}

export interface Transfer {
  id: string
  reference: string
  status: 'draft' | 'reviewing' | 'revalidating' | 'awaiting_acceptance' | 'submitting' | 'confirmed' | 'failed' | string
  sourceAccountId: string
  beneficiary: {
    id: string | null
    name: string
    bankName: string
    bankCode: string
    accountNumber: string
  }
  amountMinor: number
  feeMinor: number
  totalDebitMinor: number
  currency: string
  memo: string | null
  scheduleType: 'immediate' | 'scheduled' | string
  scheduledFor: string | null
  availableBalanceMinor: number | null
  resultingBalanceMinor: number | null
  estimatedArrivalAt: string | null
  failureCode: string | null
  failureReason: string | null
  revalidationHash: string | null
  acceptedValues: Record<string, unknown> | null
  events?: TransferEvent[]
  submittedAt: string | null
  confirmedAt: string | null
  createdAt: string
}

export interface TransferQuote {
  sourceAccountId: string
  beneficiaryId: string
  beneficiaryName: string
  amountMinor: number
  feeMinor: number
  totalDebitMinor: number
  currency: string
  availableBalanceMinor: number
  ledgerBalanceMinor: number
  pendingHoldsMinor: number
  resultingBalanceMinor: number
  minimumAmountMinor: number
  maximumAmountMinor: number
  dailyLimitMinor: number
  dailyUsedMinor: number
  dailyRemainingMinor: number
  monthlyLimitMinor: number
  monthlyUsedMinor: number
  monthlyRemainingMinor: number
  coolingOffActive: boolean
  coolingOffUntil: string | null
  scheduleType: string
  scheduledFor: string | null
  estimatedArrivalAt: string
  accountStatus: string
  canTransfer: boolean
  blockers: string[]
  generatedAt: string
  revalidationHash: string
}

export interface Card {
  id: string
  accountId: string
  accountName: string
  nameOnCard: string
  brand: string
  cardType: 'virtual' | 'physical' | string
  last4: string
  expMonth: number
  expYear: number
  status: 'active' | 'frozen' | 'cancelled' | string
  spendLimitMinor: number
  controls: {
    online: boolean
    atm: boolean
    international: boolean
    contactless: boolean
  }
  travelNotice: { country: string; startsAt: string; endsAt: string } | null
  frozenAt: string | null
  createdAt: string
}

export interface Statement {
  id: string
  accountId: string
  accountName: string
  accountNumber: string
  period: string
  status: 'queued' | 'generating' | 'ready' | 'failed' | string
  sha256: string | null
  sizeBytes: number
  transactionCount: number
  openingBalanceMinor: number
  closingBalanceMinor: number
  creditsMinor: number
  debitsMinor: number
  generatedAt: string | null
  failureReason: string | null
  createdAt: string
}

export interface NotificationItem {
  id: string
  title: string
  body: string
  category: string
  readAt: string | null
  meta: Record<string, unknown> | null
  createdAt: string
}

export interface Device {
  id: string
  name: string
  platform: string | null
  trusted: boolean
  lastSeenAt: string | null
  createdAt: string
}

export interface AuditLog {
  id: string
  action: string
  actor: string
  subjectType: string | null
  subjectId: string | null
  ip: string | null
  meta: Record<string, unknown> | null
  hash: string
  prevHash: string | null
  createdAt: string
}

export interface Insights {
  rangeDays: number
  from: string
  to: string
  totalSpendMinor: number
  totalIncomeMinor: number
  netMinor: number
  averageDailySpendMinor: number
  byCategory: { category: string; amountMinor: number; count: number }[]
  topCounterparties: { name: string; amountMinor: number; count: number }[]
  monthly: { month: string; incomeMinor: number; spendMinor: number }[]
}

export interface KycDocument {
  id: string
  type: string
  status: string
  scanStatus: string
  originalName: string | null
  mime: string | null
  sizeBytes: number
  sha256: string | null
  rejectionReason: string | null
  uploadedAt: string | null
  verifiedAt: string | null
}

export interface OnboardingStatus {
  kycStatus: string
  kycTier: number
  accountType: 'current' | 'savings' | string
  identity: {
    bvnCaptured: boolean
    ninCaptured: boolean
    dateOfBirth: string | null
  }
  address: {
    completed: boolean
    address: string | null
    city: string | null
    state: string | null
  }
  documents: KycDocument[]
  verifiedTypes: string[]
  requiredTypes: string[]
}

export interface SettingsResponse {
  profile: User
  security: {
    twoFactorEnabled: boolean
    lastLoginAt: string | null
    activeSessions: number
  }
  devices: Device[]
}
