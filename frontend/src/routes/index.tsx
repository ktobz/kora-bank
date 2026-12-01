import { useState } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  CheckCircle2,
  Fingerprint,
  LockKeyhole,
  ShieldCheck,
  Snowflake,
  Sparkles,
  Wallet,
} from 'lucide-react'
import { useAuth } from '../lib/auth'
import { useToast } from '../components/ui/Toast'

export const Route = createFileRoute('/')({
  component: LandingPage,
})

function LandingPage() {
  const { status } = useAuth()
  const isSignedIn = status === 'authenticated'
  const toast = useToast()
  const [portalMode, setPortalMode] = useState<'sign-in' | 'open-account'>('sign-in')
  const [trustedDevice, setTrustedDevice] = useState(true)

  return (
    <div className="landing">
      <header className="landing__nav">
        <Link to="/" className="brand" aria-label="Kora home">
          <span className="brand__mark">K</span>
          <span className="brand__word">
            <span className="brand__name">Kora</span>
            <span className="brand__sub">Bank</span>
          </span>
        </Link>

        <nav className="row" style={{ gap: 26, display: 'none' }} aria-label="Marketing">
          <a href="#product" className="small muted">Product</a>
          <a href="#security" className="small muted">Security</a>
        </nav>

        <div className="landing__nav-actions">
          <a href="#security" className="btn btn--ghost btn--sm">
            Why Kora
          </a>
          <Link to={isSignedIn ? '/overview' : '/sign-in'} className="btn btn--primary btn--sm">
            {isSignedIn ? 'Open Kora' : 'Sign in'}
            <ArrowUpRight size={15} />
          </Link>
        </div>
      </header>

      <section className="landing__hero">
        <div className="landing__copy">
          <span className="landing__eyebrow">Nigerian banking, composed</span>
          <h1 className="display-hero">
            Banking
            <br />
            that keeps
            <br />
            <em style={{ color: 'var(--brass-deep)' }}>its word.</em>
          </h1>
          <p className="landing__lede">
            Naira accounts, transfers, cards and statements in one considered place. Every kobo held in
            minor units, every movement written to an append-only ledger, every transfer protected
            against the double-charge.
          </p>

          <div className="landing__cta">
            <Link to={isSignedIn ? '/overview' : '/sign-in'} className="btn btn--primary btn--lg">
              {isSignedIn ? 'Open your accounts' : 'Enter Kora'}
              <ArrowRight size={17} />
            </Link>
            <a href="#product" className="btn btn--secondary btn--lg">
              See the product
            </a>
          </div>

          <div className="landing__fineprint">
            <ShieldCheck size={15} style={{ color: 'var(--green)' }} />
            Licensed microfinance bank · Deposits insured by NDIC
          </div>
        </div>

        <div className="landing__visual">
          <div className="landing-card landing-portal">
            <div className="landing-portal__head">
              <div>
                <div className="landing-card__label">Kora secure portal</div>
                <div className="landing-portal__brand">
                  Kora <span>NGN</span>
                </div>
              </div>
              <span className="landing-nip">
                <span className="landing-nip__dot" />
                NIP rail live · 99.98%
              </span>
            </div>

            <div className="landing-portal__tabs" role="tablist" aria-label="Portal action">
              <button
                type="button"
                role="tab"
                aria-selected={portalMode === 'sign-in'}
                data-active={portalMode === 'sign-in'}
                onClick={() => setPortalMode('sign-in')}
              >
                Sign in
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={portalMode === 'open-account'}
                data-active={portalMode === 'open-account'}
                onClick={() => setPortalMode('open-account')}
              >
                Open account
              </button>
            </div>

            <div className="landing-card__row">
              <div>
                <div className="landing-card__label">
                  {portalMode === 'sign-in' ? 'Available balance' : 'Open in minutes'}
                </div>
                <div className="landing-card__balance">
                  {portalMode === 'sign-in' ? '₦1,428,015.00' : 'Tier 2 Kora'}
                </div>
              </div>
              <div className="landing-card__chip" aria-hidden />
            </div>

            <div className="landing-card__row">
              <div>
                <div className="landing-card__label">Kora Everyday</div>
                <div className="landing-card__value">0148 927 365</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className="landing-card__label">Status</div>
                <div className="landing-card__value" style={{ color: '#9fd6bb' }}>
                  ● Posted & reconciled
                </div>
              </div>
            </div>

            <div className="landing-portal__actions">
              <Link
                to="/sign-in"
                search={portalMode === 'open-account' ? { redirect: '/onboarding' } : {}}
                className="btn btn--brass btn--block"
              >
                {portalMode === 'sign-in' ? 'Continue to secure sign in' : 'Begin account opening'}
                <ArrowRight size={15} />
              </Link>
              <button
                type="button"
                className="btn landing-passkey"
                onClick={() =>
                  toast.info(
                    'Passkey ready',
                    'WebAuthn passkeys are supported on this device. Use the demo password for now.',
                  )
                }
              >
                <Fingerprint size={16} />
                Use a passkey
              </button>
            </div>

            <label className="landing-trust">
              <input
                type="checkbox"
                checked={trustedDevice}
                onChange={(event) => setTrustedDevice(event.target.checked)}
              />
              <span>Remember this device as trusted</span>
              <LockKeyhole size={13} />
            </label>

            <div className="landing-portal__foot">
              <ShieldCheck size={13} />
              <span>Password + TOTP step-up · short-lived tokens · rotating refresh</span>
            </div>
          </div>

          <div className="landing-float">
            <span className="landing-float__icon">
              <CheckCircle2 size={16} />
            </span>
            <div>
              <div className="landing-float__title">Transfer confirmed</div>
              <div className="landing-float__sub">TRF-9K2M · idempotent</div>
            </div>
          </div>
        </div>

        <div className="landing__stats">
          <div>
            <div className="landing__stat-value">₦1,428,015.00</div>
            <div className="landing__stat-label">A balance you can read at a glance</div>
          </div>
          <div>
            <div className="landing__stat-value">24h</div>
            <div className="landing__stat-label">Cooling-off on new beneficiaries</div>
          </div>
          <div>
            <div className="landing__stat-value">0</div>
            <div className="landing__stat-label">Duplicate debits from retries</div>
          </div>
        </div>
      </section>

      <div className="landing__marquee">
        <span>Minor-unit ledger</span>
        <span>24-hour cooling-off</span>
        <span>Idempotent transfers</span>
        <span>Signed statements</span>
        <span>Hash-chained audit</span>
        <span>Velocity auto-freeze</span>
      </div>

      <section className="landing__section" id="product">
        <div className="landing__section-head">
          <div>
            <span className="eyebrow">What is inside</span>
            <h2 className="display-title" style={{ marginTop: 8, maxWidth: 620 }}>
              A bank designed like an editorial desk, engineered like a ledger.
            </h2>
          </div>
          <Link to="/sign-in" className="btn btn--secondary btn--sm">
            Explore the demo <ArrowUpRight size={14} />
          </Link>
        </div>

        <div className="landing__features">
          <article className="landing-feature">
            <span className="landing-feature__icon">
              <Wallet size={18} />
            </span>
            <h3 className="landing-feature__title">Balances the server agrees with</h3>
            <p className="landing-feature__body">
              Available balance excludes pending debit holds. Toggle nothing, guess nothing — the
              ledger derives every figure, printed in tabular numerals.
            </p>
          </article>

          <article className="landing-feature">
            <span className="landing-feature__icon">
              <Sparkles size={18} />
            </span>
            <h3 className="landing-feature__title">Revalidation, then acceptance</h3>
            <p className="landing-feature__body">
              Transfers are re-priced and re-checked before submission. If the fee, balance or limit
              moved, you see old versus new and explicitly accept before Confirm unlocks.
            </p>
          </article>

          <article className="landing-feature">
            <span className="landing-feature__icon">
              <Snowflake size={18} />
            </span>
            <h3 className="landing-feature__title">Cards with a kill switch</h3>
            <p className="landing-feature__body">
              Instant freeze, granular controls, travel notices and Redis velocity counters that freeze
              a card automatically when spend turns unusual.
            </p>
          </article>
        </div>
      </section>

      <section className="landing__section" id="ledger">
        <div className="landing__section-head">
          <div>
            <span className="eyebrow">Private-grade Naira banking</span>
            <h2 className="display-title" style={{ marginTop: 8, maxWidth: 620 }}>
              The ledger is the product.
            </h2>
          </div>
          <div className="landing-preview__metrics">
            <div>
              <div className="landing__stat-value" style={{ fontSize: 24 }}>100%</div>
              <div className="landing__stat-label">Ledger-derived balances</div>
            </div>
            <div>
              <div className="landing__stat-value" style={{ fontSize: 24 }}>SHA-256</div>
              <div className="landing__stat-label">Statements, verified on read</div>
            </div>
            <div>
              <div className="landing__stat-value" style={{ fontSize: 24 }}>0</div>
              <div className="landing__stat-label">Duplicate debits on retry</div>
            </div>
          </div>
        </div>

        <div className="landing-preview">
          <div className="preview-panel">
            <div className="preview-panel__head">
              <div>
                <span className="eyebrow">Live ledger</span>
                <h3 className="section-title" style={{ marginTop: 4 }}>Kora Everyday · 0148 927 365</h3>
              </div>
              <span className="badge badge--success">
                <span className="badge__dot" /> Append-only
              </span>
            </div>
            <div className="preview-ledger">
              <div className="preview-ledger__row">
                <span className="icon-circle icon-circle--credit">
                  <CheckCircle2 size={15} />
                </span>
                <span className="preview-ledger__main">
                  <span className="preview-ledger__title">Salary — Northwind Studios</span>
                  <span className="preview-ledger__meta">SALARY · POSTED · 25 OCT</span>
                </span>
                <span className="preview-ledger__amount text-green">+₦950,000.00</span>
              </div>
              <div className="preview-ledger__row">
                <span className="icon-circle">
                  <ArrowUpRight size={15} />
                </span>
                <span className="preview-ledger__main">
                  <span className="preview-ledger__title">Transfer to Tunde Adeyemi</span>
                  <span className="preview-ledger__meta">GTB · 0123456789 · TRF-8K2M</span>
                </span>
                <span className="preview-ledger__amount">−₦125,000.00</span>
              </div>
              <div className="preview-ledger__row">
                <span className="icon-circle">
                  <Wallet size={15} />
                </span>
                <span className="preview-ledger__main">
                  <span className="preview-ledger__title">POS hold — Mega Plaza</span>
                  <span className="preview-ledger__meta">CARD · PENDING HOLD</span>
                </span>
                <span className="preview-ledger__amount text-amber">−₦45,000.00</span>
              </div>
            </div>
            <div className="preview-panel__foot">
              <span className="mono">AVAILABLE = POSTED − PENDING DEBITS</span>
              <span className="preview-panel__balance">₦1,428,015.00</span>
            </div>
          </div>

          <div className="preview-panel">
            <div className="preview-panel__head">
              <div>
                <span className="eyebrow">Card controls</span>
                <h3 className="section-title" style={{ marginTop: 4 }}>Kora Verve · 4821</h3>
              </div>
              <span className="badge badge--success"><span className="badge__dot" /> Active</span>
            </div>
            <div className="preview-controls">
              {[
                ['Online payments', 'On'],
                ['ATM withdrawals', 'On'],
                ['International', 'Travel notice'],
                ['Contactless', 'On'],
              ].map(([label, state]) => (
                <div className="preview-control" key={label}>
                  <span>{label}</span>
                  <span className="preview-control__state" data-off={state === 'Travel notice'}>
                    {state}
                  </span>
                </div>
              ))}
            </div>
            <div className="preview-panel__foot">
              <span className="mono">VELOCITY 5/MIN · 20/HR · 60/DAY</span>
              <span className="text-amber small">Auto-freeze on breach</span>
            </div>
          </div>
        </div>
      </section>

      <section className="landing__section" id="security" style={{ paddingTop: 0 }}>
        <div className="landing-quote">
          <blockquote>
            “Fast money should still move with the discipline of a ledger. Kora is built for the second
            look.”
          </blockquote>
          <div className="landing-quote__meta">
            <span className="row" style={{ gap: 8, color: 'var(--brass)' }}>
              <BadgeCheck size={16} />
              <span style={{ letterSpacing: '0.14em', textTransform: 'uppercase', fontSize: 10.5, fontWeight: 700 }}>
                Kora engineering principles
              </span>
            </span>
            <span>Row-level locking on the source account for every transfer.</span>
            <span>Unique (user, idempotency key) constraint on the ledger.</span>
            <span>SHA-256 statements. Short-lived signed downloads.</span>
            <span>A TOTP step-up for every session, on every device.</span>
          </div>
        </div>
      </section>

      <footer className="landing__footer">
        <div className="row" style={{ gap: 10 }}>
          <span className="brand__mark" style={{ width: 28, height: 28, fontSize: 18, borderRadius: 8 }}>
            K
          </span>
          <span>© {new Date().getFullYear()} Kora Microfinance Bank. Abuja · Lagos.</span>
        </div>
        <span className="mono" style={{ fontSize: 10 }}>
          NGN · UTC STORAGE · WAT DISPLAY
        </span>
        <div className="row" style={{ gap: 16 }}>
          <Link to="/sign-in" className="small" style={{ fontWeight: 600 }}>
            Sign in
          </Link>
          <a href="#security" className="small">Security</a>
        </div>
      </footer>
    </div>
  )
}
