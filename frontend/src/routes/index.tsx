import { useState } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { ArrowDownLeft, ArrowUpRight, CreditCard, FileText, ShieldCheck } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { AuthPortal } from '../features/auth/AuthPortal'
import type { PortalMode } from '../features/auth/AuthPortal'
import { Badge } from '../components/ui/Badge'

export const Route = createFileRoute('/')({
  component: LandingPage,
})

function LandingPage() {
  const { status } = useAuth()
  const isSignedIn = status === 'authenticated'
  const [mode, setMode] = useState<PortalMode>('sign-in')

  const activateOpenAccount = () => {
    setMode('open-account')
    document.getElementById('portal')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  return (
    <div className="landing">
      <section className="landing-hero">
        <header className="landing-topbar">
          <Link to="/" className="brand" aria-label="Kora home">
            <span className="brand__mark">K</span>
            <span className="brand__word">
              <span className="brand__name">Kora</span>
              <span className="brand__sub">Bank</span>
            </span>
          </Link>

          <div className="landing-topbar__actions">
            <a href="#showcase" className="landing-topbar__link">
              How it works
            </a>
            {isSignedIn ? (
              <Link to="/overview" className="btn btn--brass btn--sm">
                Open Kora
              </Link>
            ) : (
              <button type="button" className="btn btn--brass btn--sm" onClick={activateOpenAccount}>
                Open account
              </button>
            )}
          </div>
        </header>

        <div className="landing-hero__center">
          <span className="portal-eyebrow">Ledger-verified Naira banking</span>
          <h1 className="portal-hero-title">Welcome back to Kora</h1>
          <p className="portal-hero-sub">
            Sign in to your Naira accounts, move money over NIP and keep every kobo reconciled against an
            append-only ledger.
          </p>

          <div id="portal">
            <AuthPortal mode={mode} onModeChange={setMode} />
          </div>

          <p className="portal-demo">
            Demo access · <span className="mono">ada@kora.ng</span> /{' '}
            <span className="mono">Password123!</span> / TOTP <span className="mono">000000</span>
          </p>
        </div>
      </section>

      <section className="landing-alabaster" id="showcase">
        <div className="showcase-intro">
          <span className="eyebrow">Private-grade Naira banking</span>
          <h2 className="showcase-title">
            Private-grade Naira banking built on an honest ledger.
          </h2>
          <p className="showcase-lede">
            Account balances derived in kobo, NIP transfers guarded by idempotency and revalidation, and an
            audit trail that can be verified byte for byte.
          </p>
        </div>

        <div className="trust-metrics">
          <div className="trust-metric">
            <span className="trust-metric__value">1 Kobo</span>
            <span className="trust-metric__label">Ledger precision (100%)</span>
            <p>Every amount is stored as an integer minor unit, never a float.</p>
          </div>
          <div className="trust-metric">
            <span className="trust-metric__value">Idempotent NIP</span>
            <span className="trust-metric__label">Transfer safety</span>
            <p>One intent, one key. Retries return the original debit, never a duplicate.</p>
          </div>
          <div className="trust-metric">
            <span className="trust-metric__value">SHA-256</span>
            <span className="trust-metric__label">Audit trail verified</span>
            <p>Statements are deterministic and the audit log is hash-chained.</p>
          </div>
        </div>

        <div className="showcase-preview">
          <div className="showcase-preview__bar">
            <span className="mono">kora.ng/overview · Live Ledger Preview</span>
            <Badge tone="success" dot>
              Reconciled
            </Badge>
          </div>

          <div className="showcase-preview__grid">
            <div className="showcase-ledger">
              <div className="row-between">
                <div>
                  <span className="eyebrow">Operating Checking</span>
                  <h3 className="showcase-account">Kora Everyday</h3>
                </div>
                <span className="mono tiny muted">0148 927 365</span>
              </div>

              <div className="showcase-balance">₦1,428,015.00</div>
              <p className="showcase-balance-note">
                Available excludes <span className="mono">₦44,000.00</span> pending hold.
              </p>

              <div className="idem-pill">
                <ShieldCheck size={13} />
                <span className="mono">idem_8f3a…91c2</span>
                <span>revalidation protected</span>
              </div>

              <div className="showcase-ledger__rows">
                <div className="showcase-ledger__row">
                  <span className="icon-circle icon-circle--credit">
                    <ArrowDownLeft size={15} />
                  </span>
                  <span className="showcase-ledger__main">
                    <span>Salary — Northwind Studios</span>
                    <span className="mono">POSTED CREDIT · 25 OCT</span>
                  </span>
                  <span className="showcase-ledger__amount text-green">+₦185,000.00</span>
                </div>
                <div className="showcase-ledger__row">
                  <span className="icon-circle">
                    <ArrowUpRight size={15} />
                  </span>
                  <span className="showcase-ledger__main">
                    <span>POS hold — Mega Plaza</span>
                    <span className="mono">PENDING HOLD · 1 D</span>
                  </span>
                  <span className="showcase-ledger__amount text-amber">−₦44,000.00</span>
                </div>
              </div>
            </div>

            <div className="showcase-controls">
              <div className="showcase-debit-card">
                <div className="row-between">
                  <div>
                    <span className="landing-card__label">Kora NGN Debit</span>
                    <div className="showcase-debit-card__brand">Kora</div>
                  </div>
                  <span className="badge badge--success">
                    <span className="badge__dot" /> Active
                  </span>
                </div>
                <div className="showcase-debit-card__number mono">•••• •••• •••• 4829</div>
                <div className="row-between">
                  <span className="mono tiny">ADA OBI</span>
                  <span className="mono tiny">09/29</span>
                  <CreditCard size={18} style={{ opacity: 0.55 }} />
                </div>
              </div>

              <div className="showcase-velocity">
                <div className="row-between">
                  <span className="eyebrow">Daily velocity</span>
                  <span className="mono tiny">₦120,000 / ₦500,000</span>
                </div>
                <div className="showcase-velocity__track">
                  <div className="showcase-velocity__fill" style={{ width: '24%' }} />
                </div>
                <span className="tiny muted">₦120,000 used of ₦500,000 today</span>
              </div>

              <div className="showcase-statements">
                <span className="icon-circle icon-circle--sm">
                  <FileText size={14} />
                </span>
                <div>
                  <div className="showcase-statements__title">Monthly statements</div>
                  <div className="tiny muted mono">SHA-256 · PDF / CSV</div>
                </div>
                <span className="badge badge--success">Verified</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <footer className="landing-footer">
        <div className="row" style={{ gap: 10 }}>
          <span className="brand__mark" style={{ width: 28, height: 28, fontSize: 17, borderRadius: 8 }}>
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
          <a href="#showcase" className="small">
            How it works
          </a>
        </div>
      </footer>
    </div>
  )
}
