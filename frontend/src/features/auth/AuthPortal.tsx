import { useEffect, useState } from 'react'
import { useForm } from '@tanstack/react-form'
import { useNavigate } from '@tanstack/react-router'
import { ArrowRight, Fingerprint, Lock, ShieldCheck } from 'lucide-react'
import { registerAccount, signIn, verifyTwoFactor } from '../../lib/auth'
import { ApiError } from '../../lib/api'
import { Button } from '../../components/ui/Button'
import { Field, TextInput } from '../../components/ui/Field'
import { useToast } from '../../components/ui/Toast'

export type PortalMode = 'sign-in' | 'open-account'

interface AuthPortalProps {
  mode: PortalMode
  onModeChange: (mode: PortalMode) => void
  redirect?: string
}

export function AuthPortal({ mode, onModeChange, redirect }: AuthPortalProps) {
  const navigate = useNavigate()
  const toast = useToast()

  const [trustedDevice, setTrustedDevice] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [challengeToken, setChallengeToken] = useState('')
  const [otpHint, setOtpHint] = useState<string | null>(null)
  const [otpStep, setOtpStep] = useState(false)

  useEffect(() => {
    setError(null)
    setOtpStep(false)
  }, [mode])

  const finishSignIn = () => {
    toast.success('Welcome back', 'Your session is secured.')
    if (redirect) {
      window.location.assign(redirect)
    } else {
      void navigate({ to: '/overview' })
    }
  }

  const signInForm = useForm({
    defaultValues: { email: '', password: '' },
    onSubmit: async ({ value }) => {
      setError(null)
      setBusy(true)

      try {
        const response = await signIn(value.email.trim(), value.password, trustedDevice)

        if (response.twoFactorRequired) {
          setChallengeToken(response.challengeToken ?? '')
          setOtpHint(response.hint ?? null)
          setOtpStep(true)
          return
        }

        finishSignIn()
      } catch (signInError) {
        setError(signInError instanceof ApiError ? signInError.message : 'We could not sign you in.')
      } finally {
        setBusy(false)
      }
    },
  })

  const otpForm = useForm({
    defaultValues: { code: '' },
    onSubmit: async ({ value }) => {
      setError(null)
      setBusy(true)

      try {
        await verifyTwoFactor(challengeToken, value.code.trim())
        finishSignIn()
      } catch (otpError) {
        setError(otpError instanceof ApiError ? otpError.message : 'That code could not be verified.')
      } finally {
        setBusy(false)
      }
    },
  })

  const openAccountForm = useForm({
    defaultValues: { name: '', email: '' },
    onSubmit: async ({ value }) => {
      setError(null)
      setBusy(true)

      try {
        await registerAccount(value.name.trim(), value.email.trim())
        toast.success('Account started', 'Complete your KYC to activate your Kora account.')
        await navigate({ to: '/onboarding' })
      } catch (registerError) {
        setError(
          registerError instanceof ApiError ? registerError.message : 'We could not start your account.',
        )
      } finally {
        setBusy(false)
      }
    },
  })

  return (
    <div className="auth-portal">
      <div className="auth-portal__top">
        <div className="auth-tabs" role="tablist" aria-label="Kora access">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'sign-in'}
            data-active={mode === 'sign-in'}
            onClick={() => onModeChange('sign-in')}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'open-account'}
            data-active={mode === 'open-account'}
            onClick={() => onModeChange('open-account')}
          >
            Open account
          </button>
        </div>
        <span className="tls-badge">
          <Lock size={11} />
          TLS
        </span>
      </div>

      {mode === 'sign-in' ? (
        otpStep ? (
          <form
            className="auth-form"
            onSubmit={(event) => {
              event.preventDefault()
              void otpForm.handleSubmit()
            }}
          >
            <div className="auth-portal__head">
              <span className="eyebrow">Device step-up</span>
              <h2 className="auth-portal__title">One more code.</h2>
              <p className="auth-portal__sub">
                Enter the 6-digit code from your authenticator to finish signing in.
              </p>
            </div>

            <otpForm.Field
              name="code"
              validators={{
                onSubmit: ({ value }) =>
                  /^\d{6}$/.test(value) ? undefined : 'Enter a valid 6-digit code.',
              }}
            >
              {(field) => {
                const fieldError = field.state.meta.errors[0]
                return (
                  <Field
                    label="Authenticator code"
                    htmlFor="portal-otp"
                    error={typeof fieldError === 'string' ? fieldError : undefined}
                    hint={otpHint ?? undefined}
                  >
                    <TextInput
                      id="portal-otp"
                      className="otp-input"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      value={field.state.value}
                      onChange={(event) => field.handleChange(event.target.value.replace(/\D/g, ''))}
                      onBlur={field.handleBlur}
                      invalid={Boolean(fieldError)}
                      placeholder="••••••"
                    />
                  </Field>
                )
              }}
            </otpForm.Field>

            {error ? <div className="note-box note-box--amber">{error}</div> : null}

            <Button type="submit" block loading={busy} size="lg">
              Verify & enter
              <ArrowRight size={16} />
            </Button>

            <button type="button" className="auth-back" onClick={() => setOtpStep(false)}>
              Use a different account
            </button>
          </form>
        ) : (
          <form
            className="auth-form"
            onSubmit={(event) => {
              event.preventDefault()
              void signInForm.handleSubmit()
            }}
          >
            <div className="auth-portal__head">
              <span className="eyebrow">Secure access</span>
              <h2 className="auth-portal__title">Sign in to Kora</h2>
              <p className="auth-portal__sub">Use your Kora credentials to continue to your ledger.</p>
            </div>

            <signInForm.Field
              name="email"
              validators={{
                onSubmit: ({ value }) =>
                  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? undefined : 'Enter a valid email address.',
              }}
            >
              {(field) => {
                const fieldError = field.state.meta.errors[0]
                return (
                  <Field
                    label="Email"
                    htmlFor="portal-email"
                    error={typeof fieldError === 'string' ? fieldError : undefined}
                  >
                    <TextInput
                      id="portal-email"
                      type="email"
                      autoComplete="email"
                      placeholder="you@example.com"
                      value={field.state.value}
                      onChange={(event) => field.handleChange(event.target.value)}
                      onBlur={field.handleBlur}
                      invalid={Boolean(fieldError)}
                    />
                  </Field>
                )
              }}
            </signInForm.Field>

            <signInForm.Field
              name="password"
              validators={{
                onSubmit: ({ value }) => (value.length >= 8 ? undefined : 'Password must be at least 8 characters.'),
              }}
            >
              {(field) => {
                const fieldError = field.state.meta.errors[0]
                return (
                  <Field
                    label="Password"
                    htmlFor="portal-password"
                    error={typeof fieldError === 'string' ? fieldError : undefined}
                  >
                    <TextInput
                      id="portal-password"
                      type="password"
                      autoComplete="current-password"
                      placeholder="Your password"
                      value={field.state.value}
                      onChange={(event) => field.handleChange(event.target.value)}
                      onBlur={field.handleBlur}
                      invalid={Boolean(fieldError)}
                    />
                  </Field>
                )
              }}
            </signInForm.Field>

            <div className="auth-row">
              <label className="auth-check">
                <input
                  type="checkbox"
                  checked={trustedDevice}
                  onChange={(event) => setTrustedDevice(event.target.checked)}
                />
                Trust this device (30 days)
              </label>
              <button
                type="button"
                className="auth-link"
                onClick={() =>
                  toast.info('Forgot password', 'Password recovery is handled by Kora support in this demo.')
                }
              >
                Forgot password?
              </button>
            </div>

            {error ? <div className="note-box note-box--amber">{error}</div> : null}

            <Button type="submit" block size="lg" loading={busy}>
              Continue to Overview
            </Button>

            <div className="auth-divider">
              <span>or</span>
            </div>

            <button
              type="button"
              className="auth-passkey"
              onClick={() =>
                toast.info('Passkey sign-in', 'WebAuthn passkeys work on trusted devices. Use your demo password here.')
              }
            >
              <Fingerprint size={16} />
              Sign in with passkey
            </button>
          </form>
        )
      ) : (
        <form
          className="auth-form"
          onSubmit={(event) => {
            event.preventDefault()
            void openAccountForm.handleSubmit()
          }}
        >
          <div className="auth-portal__head">
            <span className="eyebrow">New to Kora</span>
            <h2 className="auth-portal__title">Open your account</h2>
            <p className="auth-portal__sub">A Naira account, a debit card and a ledger you can audit.</p>
          </div>

          <openAccountForm.Field
            name="name"
            validators={{
              onSubmit: ({ value }) => (value.trim().length >= 2 ? undefined : 'Enter your full legal name.'),
            }}
          >
            {(field) => {
              const fieldError = field.state.meta.errors[0]
              return (
                <Field
                  label="Full legal name"
                  htmlFor="portal-name"
                  error={typeof fieldError === 'string' ? fieldError : undefined}
                >
                  <TextInput
                    id="portal-name"
                    autoComplete="name"
                    placeholder="Ada Obi"
                    value={field.state.value}
                    onChange={(event) => field.handleChange(event.target.value)}
                    onBlur={field.handleBlur}
                    invalid={Boolean(fieldError)}
                  />
                </Field>
              )
            }}
          </openAccountForm.Field>

          <openAccountForm.Field
            name="email"
            validators={{
              onSubmit: ({ value }) =>
                /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? undefined : 'Enter a valid email address.',
            }}
          >
            {(field) => {
              const fieldError = field.state.meta.errors[0]
              return (
                <Field
                  label="Work or personal email"
                  htmlFor="portal-open-email"
                  error={typeof fieldError === 'string' ? fieldError : undefined}
                >
                  <TextInput
                    id="portal-open-email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@company.com"
                    value={field.state.value}
                    onChange={(event) => field.handleChange(event.target.value)}
                    onBlur={field.handleBlur}
                    invalid={Boolean(fieldError)}
                  />
                </Field>
              )
            }}
          </openAccountForm.Field>

          {error ? <div className="note-box note-box--amber">{error}</div> : null}

          <Button type="submit" variant="brass" block size="lg" loading={busy}>
            Start KYC Verification
            <ArrowRight size={16} />
          </Button>

          <div className="auth-retention">
            <ShieldCheck size={14} />
            <span>Documents are virus-scanned and purged after verification.</span>
          </div>
        </form>
      )}

      <div className="auth-portal__footer">
        <span>Protected by Sanctum token rotation</span>
        <span aria-hidden>·</span>
        <span>1 Kobo ledger precision</span>
        <span aria-hidden>·</span>
        <span>SHA-256 audit log</span>
      </div>
    </div>
  )
}
