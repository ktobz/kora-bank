import { useState } from 'react'
import { Link, createFileRoute, redirect, useNavigate } from '@tanstack/react-router'
import { useForm } from '@tanstack/react-form'
import { ArrowLeft, ArrowRight, Fingerprint, Lock, ShieldCheck } from 'lucide-react'
import { isAuthenticated, signIn, verifyTwoFactor } from '../lib/auth'
import { ApiError } from '../lib/api'
import { validateSignInSearch } from '../lib/filters'
import { Button } from '../components/ui/Button'
import { Field, TextInput } from '../components/ui/Field'
import { useToast } from '../components/ui/Toast'

export const Route = createFileRoute('/sign-in')({
  validateSearch: validateSignInSearch,
  beforeLoad: () => {
    if (isAuthenticated()) {
      throw redirect({ to: '/overview' })
    }
  },
  component: SignInPage,
})

function SignInPage() {
  const search = Route.useSearch()
  const navigate = useNavigate()
  const toast = useToast()

  const [step, setStep] = useState<'credentials' | 'two-factor'>('credentials')
  const [challengeToken, setChallengeToken] = useState('')
  const [hint, setHint] = useState<string | null>(null)
  const [signInError, setSignInError] = useState<string | null>(null)
  const [otpError, setOtpError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const form = useForm({
    defaultValues: { email: 'ada@kora.ng', password: 'Password123!' },
    onSubmit: async ({ value }) => {
      setSignInError(null)
      setBusy(true)

      try {
        const response = await signIn(value.email.trim(), value.password)

        if (response.twoFactorRequired) {
          setChallengeToken(response.challengeToken ?? '')
          setHint(response.hint ?? null)
          setStep('two-factor')
          return
        }

        toast.success('Welcome back', 'Your session is secured.')
        if (search.redirect) {
          window.location.assign(search.redirect)
        } else {
          await navigate({ to: '/overview' })
        }
      } catch (error) {
        if (error instanceof ApiError) {
          setSignInError(error.message)
        } else {
          setSignInError('We could not sign you in. Please try again.')
        }
      } finally {
        setBusy(false)
      }
    },
  })

  const otpForm = useForm({
    defaultValues: { code: '' },
    onSubmit: async ({ value }) => {
      setOtpError(null)
      setBusy(true)

      try {
        await verifyTwoFactor(challengeToken, value.code.trim())
        toast.success('Verified', 'Device step-up complete.')
        if (search.redirect) {
          window.location.assign(search.redirect)
        } else {
          await navigate({ to: '/overview' })
        }
      } catch (error) {
        setOtpError(error instanceof ApiError ? error.message : 'That code could not be verified.')
      } finally {
        setBusy(false)
      }
    },
  })

  return (
    <div className="auth-page">
      <section className="auth-page__editorial">
        <Link to="/" className="brand" aria-label="Kora home">
          <span className="brand__mark">K</span>
          <span className="brand__word">
            <span className="brand__name">Kora</span>
            <span className="brand__sub">Bank</span>
          </span>
        </Link>

        <div className="auth-copy">
          <span className="landing__eyebrow" style={{ color: 'var(--brass)' }}>
            Secure access
          </span>
          <h1>
            Your money,
            <br />
            exactly where
            <br />
            you left it.
          </h1>
          <p>
            Every session is protected by a short-lived token, rotating refresh credentials and a
            device step-up. Nothing else moves.
          </p>
        </div>

        <div className="auth-proof">
          <div className="auth-proof__item">
            <ShieldCheck size={16} />
            <span>256-bit TLS · Sanctum token rotation · TOTP step-up</span>
          </div>
          <div className="auth-proof__item">
            <Fingerprint size={16} />
            <span>Trusted device management and append-only audit trail</span>
          </div>
          <div className="auth-proof__item">
            <Lock size={16} />
            <span>NDIC-insured deposits up to ₦500,000</span>
          </div>
        </div>
      </section>

      <section className="auth-page__form">
        <div className="auth-card">
          <div className="auth-card__head">
            <span className="eyebrow">Customer sign in</span>
            <h1 className="auth-card__title">
              {step === 'credentials' ? 'Sign in to Kora.' : 'One more step.'}
            </h1>
            <p className="auth-card__sub">
              {step === 'credentials'
                ? 'Use your Kora email and password. We will then ask for your authenticator code.'
                : 'Enter the 6-digit code from your authenticator app to finish signing in.'}
            </p>
          </div>

          {step === 'credentials' ? (
            <form
              className="auth-card__form"
              onSubmit={(event) => {
                event.preventDefault()
                void form.handleSubmit()
              }}
            >
              <form.Field
                name="email"
                validators={{
                  onSubmit: ({ value }) =>
                    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? undefined : 'Enter a valid email address.',
                }}
              >
                {(field) => {
                  const error = field.state.meta.errors[0]
                  return (
                    <Field
                      label="Email address"
                      htmlFor="email"
                      error={typeof error === 'string' ? error : undefined}
                    >
                      <TextInput
                        id="email"
                        type="email"
                        autoComplete="email"
                        value={field.state.value}
                        onChange={(event) => field.handleChange(event.target.value)}
                        onBlur={field.handleBlur}
                        invalid={Boolean(error)}
                        placeholder="you@example.com"
                      />
                    </Field>
                  )
                }}
              </form.Field>

              <form.Field
                name="password"
                validators={{
                  onSubmit: ({ value }) => (value.length >= 8 ? undefined : 'Password must be at least 8 characters.'),
                }}
              >
                {(field) => {
                  const error = field.state.meta.errors[0]
                  return (
                    <Field
                      label="Password"
                      htmlFor="password"
                      error={typeof error === 'string' ? error : undefined}
                    >
                      <TextInput
                        id="password"
                        type="password"
                        autoComplete="current-password"
                        value={field.state.value}
                        onChange={(event) => field.handleChange(event.target.value)}
                        onBlur={field.handleBlur}
                        invalid={Boolean(error)}
                        placeholder="Your password"
                      />
                    </Field>
                  )
                }}
              </form.Field>

              {signInError ? <div className="note-box note-box--amber" role="alert">{signInError}</div> : null}

              <Button type="submit" size="lg" block loading={busy}>
                Continue
              </Button>

              <button
                type="button"
                className="btn btn--secondary btn--block"
                onClick={() =>
                  toast.info(
                    'Passkey sign-in',
                    'WebAuthn passkeys are supported on trusted devices. Use password + TOTP for this demo.',
                  )
                }
              >
                <Fingerprint size={16} />
                Use a passkey
              </button>

              <div className="demo-card">
                <div style={{ fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', fontSize: 9.5 }}>
                  Demo customer
                </div>
                <div className="demo-card__row">
                  <span>Email</span>
                  <span>ada@kora.ng</span>
                </div>
                <div className="demo-card__row">
                  <span>Password</span>
                  <span>Password123!</span>
                </div>
                <div className="demo-card__row">
                  <span>Authenticator</span>
                  <span>000000</span>
                </div>
                <span style={{ fontSize: 10.5 }}>
                  Demo codes are accepted only in local builds. Use a real TOTP app in production.
                </span>
              </div>
            </form>
          ) : (
            <form
              className="auth-card__form"
              onSubmit={(event) => {
                event.preventDefault()
                void otpForm.handleSubmit()
              }}
            >
              <otpForm.Field
                name="code"
                validators={{
                  onSubmit: ({ value }) =>
                    /^\d{6}$/.test(value) ? undefined : 'Enter the 6-digit code from your authenticator.',
                }}
              >
                {(field) => {
                  const error = field.state.meta.errors[0]
                  return (
                    <Field
                      label="Authenticator code"
                      htmlFor="otp"
                      error={typeof error === 'string' ? error : undefined}
                      hint={hint ?? undefined}
                    >
                      <TextInput
                        id="otp"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        className="otp-input"
                        value={field.state.value}
                        onChange={(event) => field.handleChange(event.target.value.replace(/\D/g, ''))}
                        onBlur={field.handleBlur}
                        invalid={Boolean(error)}
                        placeholder="••••••"
                      />
                    </Field>
                  )
                }}
              </otpForm.Field>

              {otpError ? <div className="note-box note-box--amber" role="alert">{otpError}</div> : null}

              <Button type="submit" size="lg" block loading={busy} iconRight={<ArrowRight size={16} />}>
                Verify & enter
              </Button>

              <button type="button" className="auth-back" onClick={() => setStep('credentials')}>
                <ArrowLeft size={14} />
                Use a different account
              </button>
            </form>
          )}

          <p className="small muted" style={{ textAlign: 'center' }}>
            New to Kora?{' '}
            <Link to="/" className="text-brass" style={{ fontWeight: 600 }}>
              Learn about the bank
            </Link>
          </p>
        </div>
      </section>
    </div>
  )
}
