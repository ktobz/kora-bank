import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, createFileRoute, redirect, useNavigate } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowRight,
  BadgeCheck,
  Camera,
  Check,
  ChevronLeft,
  IdCard,
  MapPin,
  ShieldCheck,
  UploadCloud,
  UserRound,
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
  { title: 'Identity', description: 'BVN, NIN and date of birth', icon: UserRound },
  { title: 'Documents', description: 'Government ID and liveness selfie', icon: IdCard },
  { title: 'Address', description: 'Residential address in Nigeria', icon: MapPin },
  { title: 'Review', description: 'Confirm and activate your accounts', icon: ShieldCheck },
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

  const [step, setStep] = useState(0)
  const [initialized, setInitialized] = useState(false)
  const [identity, setIdentity] = useState({ bvn: '', nin: '', dateOfBirth: '' })
  const [address, setAddress] = useState({ address: '', city: '', state: '' })
  const [formError, setFormError] = useState<string | null>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)

  const status = onboarding.data?.onboarding

  useEffect(() => {
    if (!status || initialized) return

    setIdentity((current) => ({
      ...current,
      dateOfBirth: current.dateOfBirth || status.identity.dateOfBirth?.slice(0, 10) || '',
    }))
    setAddress((current) => ({
      address: current.address || status.address.address || '',
      city: current.city || status.address.city || '',
      state: current.state || status.address.state || '',
    }))

    const nextStep = !status.identity.bvnCaptured
      ? 0
      : !(status.verifiedTypes.includes('id_card') && status.verifiedTypes.includes('selfie'))
        ? 1
        : !status.address.completed
          ? 2
          : 3

    setStep(nextStep)
    setInitialized(true)
  }, [status, initialized])

  const identityMutation = useMutation({
    mutationFn: submitIdentity,
    onSuccess: (response) => {
      setAuthUser(response.user)
      void client.invalidateQueries({ queryKey: queryKeys.onboarding })
      setStep(1)
      setFormError(null)
      toast.success('Identity captured', 'Now upload your government ID and liveness selfie.')
    },
    onError: (error) => {
      setFormError(error instanceof ApiError ? error.message : 'Could not verify your identity.')
    },
  })

  const addressMutation = useMutation({
    mutationFn: submitAddress,
    onSuccess: (response) => {
      setAuthUser(response.user)
      void client.invalidateQueries({ queryKey: queryKeys.onboarding })
      setStep(3)
      setFormError(null)
      toast.success('Address saved', 'Review your details and complete onboarding.')
    },
    onError: (error) => {
      setFormError(error instanceof ApiError ? error.message : 'Could not save your address.')
    },
  })

  const uploadMutation = useMutation({
    mutationFn: uploadKycDocument,
    onSuccess: (document) => {
      setUploadError(null)
      void client.invalidateQueries({ queryKey: queryKeys.onboarding })
      toast.success(
        document.status === 'verified' ? 'Document verified' : 'Document uploaded',
        document.status === 'verified' ? 'The file passed malware and integrity checks.' : 'Scanning in progress.',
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
      void client.invalidateQueries({ queryKey: queryKeys.onboarding })
      void client.invalidateQueries({ queryKey: queryKeys.accounts })
      void client.invalidateQueries({ queryKey: queryKeys.settings })
      toast.success('Verification complete', 'Your Kora accounts are ready.')
      void navigate({ to: '/overview' })
    },
    onError: (error) => {
      setFormError(error instanceof ApiError ? error.message : 'Could not complete verification.')
    },
  })

  if (onboarding.isPending) {
    return (
      <div className="onboarding-page">
        <header className="onboarding-header">
          <Link to="/overview" className="brand">
            <span className="brand__mark">K</span>
            <span className="brand__word">
              <span className="brand__name">Kora</span>
              <span className="brand__sub">Bank</span>
            </span>
          </Link>
        </header>
        <div className="onboarding-body" aria-busy="true">
          <div className="skeleton-stack">
            {[0, 1, 2, 3].map((index) => (
              <span key={index} className="skeleton skeleton--text" style={{ width: '80%', height: 18 }} />
            ))}
          </div>
          <div className="onboarding-panel">
            <span className="skeleton skeleton--title" style={{ width: 220 }} />
            <div className="skeleton-stack">
              <span className="skeleton" style={{ height: 46, width: '100%' }} />
              <span className="skeleton" style={{ height: 46, width: '100%' }} />
              <span className="skeleton" style={{ height: 46, width: '100%' }} />
            </div>
            <span className="skeleton" style={{ height: 48, width: 180 }} />
          </div>
        </div>
      </div>
    )
  }

  if (onboarding.isError || !status) {
    return (
      <div className="onboarding-page">
        <header className="onboarding-header">
          <Link to="/overview" className="brand">
            <span className="brand__mark">K</span>
            <span className="brand__word">
              <span className="brand__name">Kora</span>
              <span className="brand__sub">Bank</span>
            </span>
          </Link>
        </header>
        <div className="onboarding-body" style={{ gridTemplateColumns: '1fr' }}>
          <div className="onboarding-panel">
            <ErrorState
              title="Verification unavailable"
              message="We could not load your verification status."
              onRetry={() => void onboarding.refetch()}
            />
          </div>
        </div>
      </div>
    )
  }

  if (status.kycStatus === 'verified') {
    return (
      <div className="onboarding-page">
        <header className="onboarding-header">
          <Link to="/overview" className="brand">
            <span className="brand__mark">K</span>
            <span className="brand__word">
              <span className="brand__name">Kora</span>
              <span className="brand__sub">Bank</span>
            </span>
          </Link>
          <Badge tone="success" dot>
            Verified · Tier {status.kycTier}
          </Badge>
        </header>
        <div className="onboarding-body" style={{ gridTemplateColumns: '1fr' }}>
          <div className="onboarding-panel">
            <div className="onboarding-success">
              <span className="success-hero__icon">
                <BadgeCheck size={28} />
              </span>
              <span className="eyebrow">Identity verified</span>
              <h1 className="display-title">You are fully onboarded.</h1>
              <p className="small muted" style={{ maxWidth: '48ch' }}>
                Your BVN, government ID, liveness selfie and address have been verified. Transfer limits
                are now at Tier {status.kycTier}.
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

  const idDocument = latestDocument(status, 'id_card')
  const selfieDocument = latestDocument(status, 'selfie')
  const documentsComplete =
    status.verifiedTypes.includes('id_card') && status.verifiedTypes.includes('selfie')
  const completedSteps = [
    status.identity.bvnCaptured,
    documentsComplete,
    status.address.completed,
    false,
  ]
  const progress = Math.round(((step + (completedSteps[step] ? 1 : 0)) / STEPS.length) * 100)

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

  return (
    <div className="onboarding-page">
      <header className="onboarding-header">
        <Link to="/overview" className="brand">
          <span className="brand__mark">K</span>
          <span className="brand__word">
            <span className="brand__name">Kora</span>
            <span className="brand__sub">Bank</span>
          </span>
        </Link>
        <div className="row" style={{ gap: 10 }}>
          <Badge tone={status.kycStatus === 'pending' ? 'warning' : 'neutral'} dot>
            {status.kycStatus}
          </Badge>
          <Link to="/overview" className="btn btn--ghost btn--sm">
            Save & exit
          </Link>
        </div>
      </header>

      <div className="onboarding-body">
        <aside className="onboarding-steps">
          <div className="stack-sm" style={{ marginBottom: 22 }}>
            <span className="eyebrow">Verification</span>
            <h1 className="display-md">{user?.name.split(' ')[0] ?? 'Your'}, let’s confirm it’s you.</h1>
            <div className="progress-track" style={{ marginTop: 8 }}>
              <div className="progress-fill" style={{ width: `${Math.max(8, progress)}%` }} />
            </div>
            <span className="tiny muted">{progress}% complete · tier {status.kycTier}</span>
          </div>

          {STEPS.map((item, index) => {
            const Icon = item.icon
            const complete = completedSteps[index] || index < step
            return (
              <div
                key={item.title}
                className="onboard-step"
                data-status={index === step ? 'active' : complete ? 'complete' : undefined}
              >
                <div className="onboard-step__rail">
                  <span className="onboard-step__num">{complete ? <Check size={12} /> : <Icon size={13} />}</span>
                  <span className="onboard-step__line" />
                </div>
                <div>
                  <div className="onboard-step__label">{item.title}</div>
                  <div className="onboard-step__desc">{item.description}</div>
                </div>
              </div>
            )
          })}
        </aside>

        <section className="onboarding-panel">
          {step === 0 ? (
            <>
              <div>
                <span className="eyebrow">Step 1 · Identity</span>
                <h2 className="display-title" style={{ marginTop: 6 }}>
                  The identity behind the account.
                </h2>
                <p className="hint" style={{ marginTop: 8 }}>
                  We check your BVN against national records. Your BVN never appears on statements and is
                  encrypted at rest.
                </p>
              </div>
              <div className="form-grid">
                <Field label="BVN" htmlFor="bvn" hint="11 digits">
                  <TextInput
                    id="bvn"
                    className="input--mono"
                    inputMode="numeric"
                    maxLength={11}
                    value={identity.bvn}
                    placeholder="22345678901"
                    onChange={(event) =>
                      setIdentity((current) => ({ ...current, bvn: event.target.value.replace(/\D/g, '') }))
                    }
                  />
                </Field>
                <Field label="NIN" htmlFor="nin" optional hint="11 digits">
                  <TextInput
                    id="nin"
                    className="input--mono"
                    inputMode="numeric"
                    maxLength={11}
                    value={identity.nin}
                    onChange={(event) =>
                      setIdentity((current) => ({ ...current, nin: event.target.value.replace(/\D/g, '') }))
                    }
                  />
                </Field>
                <Field label="Date of birth" htmlFor="dob" className="form-field--full" hint="You must be 18 or older.">
                  <TextInput
                    id="dob"
                    type="date"
                    max={new Date(new Date().setFullYear(new Date().getFullYear() - 18)).toISOString().slice(0, 10)}
                    value={identity.dateOfBirth}
                    onChange={(event) => setIdentity((current) => ({ ...current, dateOfBirth: event.target.value }))}
                  />
                </Field>
              </div>
              {formError ? <div className="note-box note-box--amber" role="alert">{formError}</div> : null}
              <div className="row-between">
                <span className="tiny muted">Your data is used only for KYC and fraud prevention.</span>
                <Button
                  size="lg"
                  loading={identityMutation.isPending}
                  disabled={identity.bvn.length !== 11 || !identity.dateOfBirth}
                  onClick={() => {
                    setFormError(null)
                    identityMutation.mutate({
                      bvn: identity.bvn,
                      nin: identity.nin || undefined,
                      dateOfBirth: identity.dateOfBirth,
                    })
                  }}
                  iconRight={<ArrowRight size={16} />}
                >
                  Continue
                </Button>
              </div>
            </>
          ) : null}

          {step === 1 ? (
            <>
              <div>
                <span className="eyebrow">Step 2 · Documents</span>
                <h2 className="display-title" style={{ marginTop: 6 }}>
                  A government ID, and a living face.
                </h2>
                <p className="hint" style={{ marginTop: 8 }}>
                  Uploads go directly to private object storage with a short-lived signed URL. Files are
                  SHA-256 hashed and virus scanned before verification.
                </p>
              </div>

              <div className="upload-grid">
                <UploadCard
                  title="Government ID"
                  description="NIN slip, passport, driver's licence or voter's card."
                  icon={<IdCard size={18} />}
                  document={idDocument}
                  busy={uploadMutation.isPending && uploadMutation.variables?.type === 'id_card'}
                  accept="image/jpeg,image/png,application/pdf"
                  onFile={(file) => handleFile('id_card', file)}
                />
                <UploadCard
                  title="Liveness selfie"
                  description="A clear, well-lit photo of you. No filters or sunglasses."
                  icon={<Camera size={18} />}
                  document={selfieDocument}
                  busy={uploadMutation.isPending && uploadMutation.variables?.type === 'selfie'}
                  accept="image/jpeg,image/png"
                  onFile={(file) => handleFile('selfie', file)}
                />
              </div>

              {uploadError ? <div className="note-box note-box--amber" role="alert">{uploadError}</div> : null}
              <div className="note-box">
                <ShieldCheck size={15} />
                <span>
                  Accepted: JPG, PNG or PDF up to 10MB. EICAR test signatures are rejected, and hashes are
                  re-checked on read.
                </span>
              </div>
              <div className="row-between">
                <Button variant="ghost" onClick={() => setStep(0)} iconLeft={<ChevronLeft size={15} />}>
                  Back
                </Button>
                <Button
                  size="lg"
                  disabled={!documentsComplete}
                  onClick={() => setStep(2)}
                  iconRight={<ArrowRight size={16} />}
                >
                  {documentsComplete ? 'Continue' : 'Waiting for verification'}
                </Button>
              </div>
            </>
          ) : null}

          {step === 2 ? (
            <>
              <div>
                <span className="eyebrow">Step 3 · Address</span>
                <h2 className="display-title" style={{ marginTop: 6 }}>
                  Where we can find you.
                </h2>
                <p className="hint" style={{ marginTop: 8 }}>
                  Use your residential address. This is used for statements and regulatory checks.
                </p>
              </div>
              <div className="form-grid">
                <Field label="Street address" htmlFor="address" className="form-field--full">
                  <TextInput
                    id="address"
                    value={address.address}
                    placeholder="14 Bourdillon Road, Ikoyi"
                    onChange={(event) => setAddress((current) => ({ ...current, address: event.target.value }))}
                  />
                </Field>
                <Field label="City" htmlFor="city">
                  <TextInput
                    id="city"
                    value={address.city}
                    onChange={(event) => setAddress((current) => ({ ...current, city: event.target.value }))}
                  />
                </Field>
                <Field label="State" htmlFor="state">
                  <TextInput
                    id="state"
                    value={address.state}
                    onChange={(event) => setAddress((current) => ({ ...current, state: event.target.value }))}
                  />
                </Field>
              </div>
              {formError ? <div className="note-box note-box--amber" role="alert">{formError}</div> : null}
              <div className="row-between">
                <Button variant="ghost" onClick={() => setStep(1)} iconLeft={<ChevronLeft size={15} />}>
                  Back
                </Button>
                <Button
                  size="lg"
                  loading={addressMutation.isPending}
                  disabled={!address.address || !address.city || !address.state}
                  onClick={() => {
                    setFormError(null)
                    addressMutation.mutate(address)
                  }}
                  iconRight={<ArrowRight size={16} />}
                >
                  Continue
                </Button>
              </div>
            </>
          ) : null}

          {step === 3 ? (
            <>
              <div>
                <span className="eyebrow">Step 4 · Review</span>
                <h2 className="display-title" style={{ marginTop: 6 }}>
                  Everything lines up.
                </h2>
                <p className="hint" style={{ marginTop: 8 }}>
                  Confirm the record below. Completing verification opens your Kora Everyday and Reserve
                  accounts.
                </p>
              </div>

              <div className="review-block">
                <div className="review-line">
                  <span className="review-line__label">Legal name</span>
                  <span className="review-line__value">{user?.name}</span>
                </div>
                <div className="review-line">
                  <span className="review-line__label">BVN</span>
                  <span className="review-line__value mono">••••••{identity.bvn.slice(-4) || '—'}</span>
                </div>
                <div className="review-line">
                  <span className="review-line__label">Date of birth</span>
                  <span className="review-line__value">
                    {identity.dateOfBirth || status.identity.dateOfBirth?.slice(0, 10) || '—'}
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
                  <span className="review-line__label">Identity documents</span>
                  <span className="review-line__value">
                    <div className="row" style={{ justifyContent: 'flex-end', gap: 6, flexWrap: 'wrap' }}>
                      {status.verifiedTypes.map((type) => (
                        <Badge key={type} tone="success">
                          {type.replace('_', ' ')}
                        </Badge>
                      ))}
                    </div>
                  </span>
                </div>
                <div className="review-line">
                  <span className="review-line__label">Malware scan</span>
                  <span className="review-line__value">
                    <Badge tone="success" dot>
                      Clean & SHA-256 verified
                    </Badge>
                  </span>
                </div>
              </div>

              {formError ? <div className="note-box note-box--amber" role="alert">{formError}</div> : null}

              <div className="row-between">
                <Button variant="ghost" onClick={() => setStep(2)} iconLeft={<ChevronLeft size={15} />}>
                  Back
                </Button>
                <Button
                  size="lg"
                  loading={completeMutation.isPending}
                  disabled={!documentsComplete || !status.identity.bvnCaptured}
                  onClick={() => completeMutation.mutate()}
                  iconLeft={<ShieldCheck size={16} />}
                >
                  Complete verification
                </Button>
              </div>
            </>
          ) : null}
        </section>
      </div>
    </div>
  )
}

function UploadCard({
  title,
  description,
  icon,
  document,
  busy,
  accept,
  onFile,
}: {
  title: string
  description: string
  icon: ReactNode
  document?: KycDocument
  busy: boolean
  accept: string
  onFile: (file: File | undefined) => void
}) {
  const complete = document?.status === 'verified'

  return (
    <label className="upload-card" data-complete={complete}>
      <span className="upload-card__icon">{complete ? <Check size={17} /> : icon}</span>
      <span className="upload-card__title">{title}</span>
      <span className="upload-card__desc">{description}</span>
      {document ? (
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <StatusBadge status={document.status} />
          <span className="tiny muted tnum">{document.uploadedAt ? formatDateTime(document.uploadedAt) : ''}</span>
        </div>
      ) : (
        <Badge tone="neutral">Not uploaded</Badge>
      )}
      {document?.rejectionReason ? <span className="tiny text-red">{document.rejectionReason}</span> : null}
      {busy ? (
        <Badge tone="warning" dot>
          Uploading…
        </Badge>
      ) : (
        <span className="row tiny" style={{ gap: 6, color: 'var(--brass-deep)', fontWeight: 600 }}>
          <UploadCloud size={13} />
          {complete ? 'Replace document' : 'Choose a file'}
        </span>
      )}
      <input
        type="file"
        className="upload-card__input"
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
