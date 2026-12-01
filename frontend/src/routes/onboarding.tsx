import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, createFileRoute, redirect, useNavigate } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  IdCard,
  Landmark,
  Lock,
  ShieldCheck,
  UploadCloud,
  Wallet,
} from 'lucide-react'
import { isAuthenticated, setAuthUser, useAuth } from '../lib/auth'
import { queryKeys } from '../lib/queryKeys'
import { formatDateTime } from '../lib/dates'
import { ApiError } from '../lib/api'
import {
  completeOnboarding,
  fetchOnboardingStatus,
  submitAddress,
  submitIdentity,
  updateAccountType,
  uploadKycDocument,
} from '../features/onboarding/api'
import { Button } from '../components/ui/Button'
import { Field, TextInput } from '../components/ui/Field'
import { Badge } from '../components/ui/Badge'
import { StatusBadge } from '../components/ui/StatusBadge'
import { ErrorState } from '../components/ui/States'
import { useToast } from '../components/ui/Toast'
import type { KycDocument, OnboardingStatus } from '../types'

export const Route = createFileRoute('/onboarding')({
  beforeLoad: () => {
    if (!isAuthenticated()) {
      throw redirect({ to: '/sign-in', search: { redirect: '/onboarding' } })
    }
  },
  component: OnboardingPage,
})

const STEPS = [
  { number: '01', label: 'Account' },
  { number: '02', label: 'Identity & KYC' },
  { number: '03', label: 'Liveness' },
  { number: '04', label: 'Review' },
]

const ACCOUNT_TYPES = [
  {
    value: 'current' as const,
    title: 'Primary Checking',
    description: 'Instant NIP transfers & Naira debit card',
    note: 'Kora Everyday',
  },
  {
    value: 'savings' as const,
    title: 'High-Yield Savings',
    description: '12.50% APY · Automated monthly statements',
    note: 'Kora Reserve',
  },
]

function latestDocument(status: OnboardingStatus | undefined, type: string): KycDocument | undefined {
  return status?.documents.find((document) => document.type === type)
}

function OnboardingPage() {
  const navigate = useNavigate()
  const client = useQueryClient()
  const toast = useToast()
  const { user } = useAuth()

  const onboarding = useQuery({
    queryKey: queryKeys.onboarding,
    queryFn: fetchOnboardingStatus,
    staleTime: 5_000,
    refetchInterval: (query) => {
      const docs = query.state.data?.onboarding.documents ?? []
      return docs.some((doc) => doc.status === 'scanning' || doc.scanStatus === 'scanning') ? 2_500 : false
    },
  })

  const status = onboarding.data?.onboarding
  const stepKey = `kora.onboarding.step.v2.${user?.id ?? 'guest'}`

  const [step, setStep] = useState(1)
  const [initialized, setInitialized] = useState(false)
  const [accountType, setAccountType] = useState<'current' | 'savings'>('current')
  const [identity, setIdentity] = useState({ bvn: '', nin: '', dateOfBirth: '' })
  const [address, setAddress] = useState({ address: '', city: '', state: '' })
  const [formError, setFormError] = useState<string | null>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)

  const idDocument = latestDocument(status, 'id_card')
  const selfieDocument = latestDocument(status, 'selfie')
  const idVerified = status?.verifiedTypes.includes('id_card') ?? false
  const selfieVerified = status?.verifiedTypes.includes('selfie') ?? false
  const addressComplete = Boolean(address.address && address.city && address.state)
  const identityCaptured = Boolean(status?.identity.bvnCaptured)

  useEffect(() => {
    if (!status || initialized) return

    setAccountType((status.accountType as 'current' | 'savings') === 'savings' ? 'savings' : 'current')
    setIdentity((current) => ({
      ...current,
      dateOfBirth: current.dateOfBirth || status.identity.dateOfBirth?.slice(0, 10) || '',
    }))
    setAddress({
      address: status.address.address ?? '',
      city: status.address.city ?? '',
      state: status.address.state ?? '',
    })

    const stored = Number(window.localStorage.getItem(stepKey))
    const baseStep = !status.identity.bvnCaptured
      ? 1
      : !idVerified
        ? 1
        : !selfieVerified
          ? 2
          : status.address.completed
            ? 3
            : 2

    const nextStep = Number.isFinite(stored) && stored >= 1 && stored <= 3 ? Math.max(baseStep, stored) : baseStep
    setStep(status.kycStatus === 'verified' ? 3 : nextStep)
    setInitialized(true)
  }, [status, initialized, stepKey, idVerified, selfieVerified])

  useEffect(() => {
    if (initialized) window.localStorage.setItem(stepKey, String(step))
  }, [step, stepKey, initialized])

  const saveAndExit = () => {
    window.localStorage.setItem(stepKey, String(step))
    toast.info('Progress saved', 'Approved KYC records and your current step are preserved.')
    void navigate({ to: '/overview' })
  }

  const saveKyc = useMutation({
    mutationFn: async () => {
      if (!identityCaptured) {
        await submitIdentity({
          bvn: identity.bvn,
          nin: identity.nin || undefined,
          dateOfBirth: identity.dateOfBirth,
          accountType,
        })
      } else {
        await updateAccountType(accountType)
      }

      await submitAddress(address)
    },
    onSuccess: () => {
      setFormError(null)
      void client.invalidateQueries({ queryKey: queryKeys.onboarding })
      toast.success('Identity saved', 'Your KYC record is encrypted and ready for liveness.')
      window.localStorage.setItem(stepKey, '2')
      setStep(2)
    },
    onError: (error) => {
      setFormError(error instanceof ApiError ? error.message : 'Could not save your KYC details.')
    },
  })

  const uploadMutation = useMutation({
    mutationFn: uploadKycDocument,
    onSuccess: (document) => {
      setUploadError(null)
      void client.invalidateQueries({ queryKey: queryKeys.onboarding })
      toast.success(
        document.status === 'verified' ? 'Document verified' : 'Document uploaded',
        document.status === 'verified'
          ? 'Virus scan and SHA-256 integrity check passed.'
          : 'Scanning in progress. This page will update.',
      )
    },
    onError: (error) => {
      setUploadError(error instanceof ApiError ? error.message : 'Upload failed. Try a smaller file.')
    },
  })

  const completeMutation = useMutation({
    mutationFn: completeOnboarding,
    onSuccess: (response) => {
      setAuthUser(response.user)
      window.localStorage.removeItem(stepKey)
      void client.invalidateQueries({ queryKey: queryKeys.onboarding })
      void client.invalidateQueries({ queryKey: queryKeys.accounts })
      void client.invalidateQueries({ queryKey: queryKeys.settings })
      toast.success('Verification complete', 'Your Kora account is ready.')
      void navigate({ to: '/overview' })
    },
    onError: (error) => {
      setFormError(error instanceof ApiError ? error.message : 'Could not complete verification.')
    },
  })

  const handleFile = (type: 'id_card' | 'selfie', file: File | undefined) => {
    if (!file) return
    setUploadError(null)

    if (file.size > 10 * 1024 * 1024) {
      setUploadError('Files must be 10MB or smaller.')
      return
    }

    if (!['image/jpeg', 'image/png', 'application/pdf'].includes(file.type)) {
      setUploadError('Use a JPG, PNG or PDF file.')
      return
    }

    if (type === 'selfie' && !file.type.startsWith('image/')) {
      setUploadError('The liveness selfie must be an image.')
      return
    }

    uploadMutation.mutate({ type, file })
  }

  const preview = useMemo(() => {
    return accountType === 'savings'
      ? {
          title: 'High-Yield Savings',
          product: 'Kora Reserve',
          detail: '12.50% APY',
        }
      : {
          title: 'Primary Checking',
          product: 'Kora Everyday',
          detail: 'NIP transfers & debit card',
        }
  }, [accountType])

  if (onboarding.isPending) {
    return (
      <div className="kyc-page">
        <KycHeader step={1} onSave={() => undefined} />
        <div className="kyc-body" aria-busy="true">
          <div className="skeleton-stack">
            <span className="skeleton skeleton--title" style={{ width: 240 }} />
            <span className="skeleton" style={{ height: 46, width: '100%' }} />
            <span className="skeleton" style={{ height: 110, width: '100%' }} />
            <span className="skeleton" style={{ height: 46, width: '100%' }} />
          </div>
          <div className="skeleton-stack">
            <span className="skeleton" style={{ height: 220, width: '100%' }} />
            <span className="skeleton" style={{ height: 150, width: '100%' }} />
          </div>
        </div>
      </div>
    )
  }

  if (onboarding.isError || !status) {
    return (
      <div className="kyc-page">
        <KycHeader step={1} onSave={() => undefined} />
        <div className="kyc-body" style={{ gridTemplateColumns: '1fr' }}>
          <div className="onboarding-panel">
            <ErrorState
              title="Verification unavailable"
              message="We could not load your KYC record."
              onRetry={() => void onboarding.refetch()}
            />
          </div>
        </div>
      </div>
    )
  }

  if (status.kycStatus === 'verified') {
    return (
      <div className="kyc-page">
        <KycHeader step={3} onSave={() => undefined} verified />
        <div className="kyc-body" style={{ gridTemplateColumns: '1fr' }}>
          <div className="onboarding-panel">
            <div className="onboarding-success">
              <span className="success-hero__icon">
                <BadgeCheck size={28} />
              </span>
              <span className="eyebrow">KYC complete</span>
              <h1 className="display-title">Your Kora account is verified.</h1>
              <p className="small muted" style={{ maxWidth: '48ch' }}>
                Tier 3 protection is active. Your account number and Naira debit card are ready in the app.
              </p>
              <Link to="/overview" className="btn btn--primary btn--lg">
                Go to your accounts <ArrowRight size={16} />
              </Link>
            </div>
          </div>
        </div>
      </div>
    )
  }

  const progress = Math.round(((step + 1) / 4) * 100)
  const canContinueIdentity =
    idVerified &&
    addressComplete &&
    Boolean(identity.dateOfBirth || status.identity.dateOfBirth) &&
    (identityCaptured || identity.bvn.length === 11)
  const canContinueLiveness = selfieVerified
  const canComplete = idVerified && selfieVerified && status.identity.bvnCaptured && status.address.completed

  const goBack = () => {
    if (step > 0) setStep(step - 1)
  }

  const goForward = () => {
    setFormError(null)

    if (step === 0) {
      setStep(1)
      return
    }

    if (step === 1) {
      if (!identityCaptured && identity.bvn.length !== 11) {
        setFormError('Enter your 11-digit BVN.')
        return
      }
      if (!addressComplete) {
        setFormError('Enter your residential address, city and state.')
        return
      }
      if (!idVerified) {
        setFormError('Upload and verify your government ID before continuing.')
        return
      }
      saveKyc.mutate()
      return
    }

    if (step === 2) {
      if (!selfieVerified) {
        setFormError('Upload your liveness selfie before continuing.')
        return
      }
      setStep(3)
      return
    }

    if (!canComplete) {
      setFormError('Complete identity, address and both document checks first.')
      return
    }

    completeMutation.mutate()
  }

  const continueLabel =
    step === 0
      ? 'Continue to Identity'
      : step === 1
        ? 'Continue to Liveness'
        : step === 2
          ? 'Continue to Review'
          : 'Complete verification'

  return (
    <div className="kyc-page">
      <KycHeader step={step} onSave={saveAndExit} />

      <div className="kyc-progress">
        <div className="kyc-progress__steps">
          {STEPS.map((item, index) => (
            <div
              key={item.number}
              className="kyc-step"
              data-status={index < step ? 'complete' : index === step ? 'active' : undefined}
            >
              <span className="kyc-step__number">
                {index < step ? <Check size={11} /> : item.number}
              </span>
              <span className="kyc-step__label">{item.label}</span>
            </div>
          ))}
        </div>
        <div className="kyc-progress__track">
          <div className="kyc-progress__fill" style={{ width: `${progress}%` }} />
        </div>
      </div>

      <div className="kyc-body">
        <section className="kyc-main">
          {step === 0 ? (
            <div className="onboarding-panel stack">
              <div>
                <span className="eyebrow">Step 1 of 4 · Account</span>
                <h1 className="display-title" style={{ marginTop: 6 }}>
                  Your Kora account.
                </h1>
                <p className="hint" style={{ marginTop: 8 }}>
                  Your account was started with these details. Continue to identity and KYC to link your
                  Naira account.
                </p>
              </div>
              <div className="review-block">
                <div className="review-line">
                  <span className="review-line__label">Legal name</span>
                  <span className="review-line__value">{user?.name}</span>
                </div>
                <div className="review-line">
                  <span className="review-line__label">Email</span>
                  <span className="review-line__value tnum">{user?.email}</span>
                </div>
                <div className="review-line">
                  <span className="review-line__label">KYC status</span>
                  <span className="review-line__value">
                    <Badge tone="warning" dot>
                      Pending KYC
                    </Badge>
                  </span>
                </div>
              </div>
              <div className="note-box">
                <Lock size={15} />
                <span>Your account number is assigned after KYC approval and never displayed in full.</span>
              </div>
            </div>
          ) : null}

          {step === 1 ? (
            <div className="onboarding-panel stack-lg">
              <div>
                <span className="eyebrow">Step 2 of 4 · Identity & KYC</span>
                <h1 className="display-title" style={{ marginTop: 6 }}>
                  Identity, with an honest record.
                </h1>
                <p className="hint" style={{ marginTop: 8 }}>
                  Select the account you want and complete Tier 3 KYC. Documents upload encrypted, are
                  virus-scanned, and purged after verification.
                </p>
              </div>

              <div>
                <span className="label">Account type</span>
                <div className="account-type-grid">
                  {ACCOUNT_TYPES.map((option) => (
                    <label
                      key={option.value}
                      className="account-type-card"
                      data-active={accountType === option.value}
                    >
                      <input
                        type="radio"
                        name="account-type"
                        value={option.value}
                        checked={accountType === option.value}
                        onChange={() => setAccountType(option.value)}
                      />
                      <span className="account-type-card__icon">
                        {option.value === 'current' ? <Wallet size={17} /> : <Landmark size={17} />}
                      </span>
                      <span className="account-type-card__body">
                        <span className="account-type-card__title">{option.title}</span>
                        <span className="account-type-card__desc">{option.description}</span>
                        <span className="account-type-card__note mono">{option.note}</span>
                      </span>
                      <span className="account-type-card__check">
                        {accountType === option.value ? <Check size={12} /> : null}
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="form-grid">
                <Field label="Date of birth" htmlFor="kyc-dob">
                  <TextInput
                    id="kyc-dob"
                    type="date"
                    max={new Date(new Date().setFullYear(new Date().getFullYear() - 18)).toISOString().slice(0, 10)}
                    value={identity.dateOfBirth}
                    onChange={(event) =>
                      setIdentity((current) => ({ ...current, dateOfBirth: event.target.value }))
                    }
                  />
                </Field>
                <Field label="BVN" htmlFor="kyc-bvn" hint={identityCaptured ? 'Already verified' : '11 digits'}>
                  <TextInput
                    id="kyc-bvn"
                    className="input--mono"
                    inputMode="numeric"
                    maxLength={11}
                    placeholder={identityCaptured ? '•••••••••••' : '22345678901'}
                    value={identity.bvn}
                    onChange={(event) =>
                      setIdentity((current) => ({ ...current, bvn: event.target.value.replace(/\D/g, '') }))
                    }
                  />
                </Field>
                <Field label="NIN" htmlFor="kyc-nin" optional hint="11 digits">
                  <TextInput
                    id="kyc-nin"
                    className="input--mono"
                    inputMode="numeric"
                    maxLength={11}
                    value={identity.nin}
                    onChange={(event) =>
                      setIdentity((current) => ({ ...current, nin: event.target.value.replace(/\D/g, '') }))
                    }
                  />
                </Field>
                <Field label="Residential address" htmlFor="kyc-address" className="form-field--full">
                  <TextInput
                    id="kyc-address"
                    placeholder="14 Bourdillon Road, Ikoyi"
                    value={address.address}
                    onChange={(event) =>
                      setAddress((current) => ({ ...current, address: event.target.value }))
                    }
                  />
                </Field>
                <Field label="City" htmlFor="kyc-city">
                  <TextInput
                    id="kyc-city"
                    value={address.city}
                    onChange={(event) => setAddress((current) => ({ ...current, city: event.target.value }))}
                  />
                </Field>
                <Field label="State" htmlFor="kyc-state">
                  <TextInput
                    id="kyc-state"
                    value={address.state}
                    onChange={(event) => setAddress((current) => ({ ...current, state: event.target.value }))}
                  />
                </Field>
              </div>

              <KycUpload
                title="Government ID"
                copy="NIN slip, passport, driver's licence or voter's card."
                icon={<IdCard size={19} />}
                document={idDocument}
                busy={uploadMutation.isPending && uploadMutation.variables?.type === 'id_card'}
                accept="image/jpeg,image/png,application/pdf"
                onFile={(file) => handleFile('id_card', file)}
                note="Encrypted direct upload · Virus-scanned & purged after verification"
              />

              {uploadError ? <div className="note-box note-box--amber">{uploadError}</div> : null}
              {formError ? <div className="note-box note-box--amber">{formError}</div> : null}
            </div>
          ) : null}

          {step === 2 ? (
            <div className="onboarding-panel stack-lg">
              <div>
                <span className="eyebrow">Step 3 of 4 · Liveness</span>
                <h1 className="display-title" style={{ marginTop: 6 }}>
                  Confirm you are present.
                </h1>
                <p className="hint" style={{ marginTop: 8 }}>
                  Upload a clear, well-lit selfie. A liveness check compares it to your government ID
                  before approval.
                </p>
              </div>

              <KycUpload
                title="Liveness selfie"
                copy="No filters, sunglasses or group photos. Face the camera in good light."
                icon={<Camera size={20} />}
                document={selfieDocument}
                busy={uploadMutation.isPending && uploadMutation.variables?.type === 'selfie'}
                accept="image/jpeg,image/png"
                onFile={(file) => handleFile('selfie', file)}
                note="Encrypted direct upload · Virus-scanned & purged after verification"
              />

              <div className="note-box">
                <ShieldCheck size={15} />
                <span>
                  Your selfie is compared to the government ID you uploaded in Step 2. Both files remain in
                  private object storage until verification completes.
                </span>
              </div>

              {uploadError ? <div className="note-box note-box--amber">{uploadError}</div> : null}
              {formError ? <div className="note-box note-box--amber">{formError}</div> : null}
            </div>
          ) : null}

          {step === 3 ? (
            <div className="onboarding-panel stack-lg">
              <div>
                <span className="eyebrow">Step 4 of 4 · Review</span>
                <h1 className="display-title" style={{ marginTop: 6 }}>
                  Everything lines up.
                </h1>
                <p className="hint" style={{ marginTop: 8 }}>
                  Confirm your account and KYC record. Completing verification activates Tier 3 protection
                  and issues your Naira account.
                </p>
              </div>

              <div className="review-block">
                <div className="review-line">
                  <span className="review-line__label">Account</span>
                  <span className="review-line__value">
                    {preview.title}
                    <div className="tiny muted">{preview.product} · {preview.detail}</div>
                  </span>
                </div>
                <div className="review-line">
                  <span className="review-line__label">Legal name</span>
                  <span className="review-line__value">{user?.name}</span>
                </div>
                <div className="review-line">
                  <span className="review-line__label">Date of birth</span>
                  <span className="review-line__value">
                    {identity.dateOfBirth || status.identity.dateOfBirth?.slice(0, 10) || '—'}
                  </span>
                </div>
                <div className="review-line">
                  <span className="review-line__label">BVN</span>
                  <span className="review-line__value mono">
                    ••••••{identity.bvn.slice(-4) || '••••'}
                  </span>
                </div>
                <div className="review-line">
                  <span className="review-line__label">Address</span>
                  <span className="review-line__value">
                    {address.address || status.address.address}, {address.city || status.address.city},{' '}
                    {address.state || status.address.state}
                  </span>
                </div>
                <div className="review-line">
                  <span className="review-line__label">Documents</span>
                  <span className="review-line__value">
                    <div className="row" style={{ justifyContent: 'flex-end', gap: 6, flexWrap: 'wrap' }}>
                      <Badge tone={idVerified ? 'success' : 'warning'} dot>
                        Government ID
                      </Badge>
                      <Badge tone={selfieVerified ? 'success' : 'warning'} dot>
                        Liveness selfie
                      </Badge>
                    </div>
                  </span>
                </div>
                <div className="review-line">
                  <span className="review-line__label">Retention</span>
                  <span className="review-line__value">Purged post-check · SHA-256 verified</span>
                </div>
              </div>

              {formError ? <div className="note-box note-box--amber">{formError}</div> : null}
            </div>
          ) : null}

          <div className="kyc-actionbar">
            <Button
              variant="secondary"
              onClick={step === 0 ? saveAndExit : goBack}
              iconLeft={<ArrowLeft size={15} />}
            >
              {step === 0 ? 'Save & exit' : 'Back'}
            </Button>
            <Button
              size="lg"
              onClick={goForward}
              loading={saveKyc.isPending || completeMutation.isPending}
              disabled={
                (step === 1 && !canContinueIdentity) ||
                (step === 2 && !canContinueLiveness) ||
                (step === 3 && !canComplete)
              }
              iconRight={<ArrowRight size={16} />}
            >
              {continueLabel}
            </Button>
          </div>
        </section>

        <aside className="kyc-side">
          <div className="kyc-preview">
            <div className="row-between">
              <span className="eyebrow">Account preview in Kora</span>
              <Badge tone="warning" dot>
                Pending KYC
              </Badge>
            </div>
            <div className="kyc-preview__product">
              <span className="kyc-preview__type">{preview.title}</span>
              <span className="kyc-preview__name">{preview.product}</span>
            </div>
            <div className="kyc-preview__number mono">•••• •••• 4829</div>
            <div className="kyc-preview__balance">₦0.00</div>
            <span className="kyc-preview__note">
              Assigned after approval · NGN · 1 kobo precision
            </span>
            <div className="kyc-preview__actions">
              <Button variant="secondary" size="sm" disabled>
                View ledger
              </Button>
              <Button size="sm" disabled>
                Transfer
              </Button>
            </div>
          </div>

          <div className="kyc-protection">
            <div className="row" style={{ gap: 9 }}>
              <span className="icon-circle icon-circle--sm">
                <ShieldCheck size={15} />
              </span>
              <div>
                <div className="section-title">Tier 3 KYC Protection</div>
                <div className="tiny muted">Unlocked after this review</div>
              </div>
            </div>
            <div className="kyc-protection__rows">
              <div className="kyc-protection__row">
                <span>Daily NIP transfer limit</span>
                <span className="mono">₦5,000,000</span>
              </div>
              <div className="kyc-protection__row">
                <span>Document retention</span>
                <span>Purged post-check</span>
              </div>
              <div className="kyc-protection__row">
                <span>Ledger currency</span>
                <span className="mono">NGN (1 Kobo)</span>
              </div>
            </div>
            <div className="note-box">
              <Lock size={14} />
              <span>Encrypted at rest · Direct-to-object-storage uploads · SHA-256 verified</span>
            </div>
          </div>

          <div className="kyc-timer">
            <Clock size={14} />
            <span>Typical approval time: under 2 minutes after liveness.</span>
          </div>
        </aside>
      </div>
    </div>
  )
}

function KycHeader({
  step,
  onSave,
  verified = false,
}: {
  step: number
  onSave: () => void
  verified?: boolean
}) {
  return (
    <header className="kyc-header">
      <Link to="/overview" className="brand brand--light" aria-label="Kora home">
        <span className="brand__mark">K</span>
        <span className="brand__word">
          <span className="brand__name">Kora</span>
          <span className="brand__sub">Bank</span>
        </span>
      </Link>

      <div className="kyc-header__meta">
        <span className="kyc-encrypted">
          <Lock size={11} />
          Encrypted KYC
        </span>
        <span className="kyc-header__step mono">
          {verified ? 'Verified' : `Step ${Math.min(step + 1, 4)} of 4`}
        </span>
        <button type="button" className="kyc-save" onClick={onSave} disabled={verified}>
          Save & exit
        </button>
      </div>
    </header>
  )
}

function KycUpload({
  title,
  copy,
  icon,
  document,
  busy,
  accept,
  onFile,
  note,
}: {
  title: string
  copy: string
  icon: ReactNode
  document?: KycDocument
  busy: boolean
  accept: string
  onFile: (file: File | undefined) => void
  note: string
}) {
  const complete = document?.status === 'verified'

  return (
    <label className="kyc-upload" data-complete={complete}>
      <span className="kyc-upload__icon">{complete ? <CheckCircle2 size={22} /> : icon}</span>
      <span className="kyc-upload__body">
        <span className="kyc-upload__title">{title}</span>
        <span className="kyc-upload__copy">{copy}</span>
        <span className="kyc-upload__note">
          <Lock size={11} />
          {note}
        </span>
        <span className="kyc-upload__status">
          {document ? (
            <>
              <StatusBadge status={document.status} />
              <span className="tiny muted tnum">
                {document.uploadedAt ? formatDateTime(document.uploadedAt) : ''}
              </span>
            </>
          ) : (
            <Badge tone="neutral">Not uploaded</Badge>
          )}
          {document?.rejectionReason ? <span className="tiny text-red">{document.rejectionReason}</span> : null}
          {busy ? (
            <Badge tone="warning" dot>
              Uploading…
            </Badge>
          ) : (
            <span className="kyc-upload__cta">
              <UploadCloud size={13} />
              {complete ? 'Replace file' : 'Choose a file'}
            </span>
          )}
        </span>
      </span>
      <input
        type="file"
        className="kyc-upload__input"
        accept={accept}
        onChange={(event) => {
          onFile(event.target.files?.[0])
          event.target.value = ''
        }}
        disabled={busy}
        aria-label={`Upload ${title}`}
      />
    </label>
  )
}
