import { useState } from 'react'
import { Link, createFileRoute, redirect } from '@tanstack/react-router'
import { Lock } from 'lucide-react'
import { isAuthenticated } from '../lib/auth'
import { validateSignInSearch } from '../lib/filters'
import { AuthPortal } from '../features/auth/AuthPortal'
import type { PortalMode } from '../features/auth/AuthPortal'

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
  const [mode, setMode] = useState<PortalMode>('sign-in')

  const activateOpenAccount = () => {
    setMode('open-account')
    document.getElementById('signin-portal')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  return (
    <div className="signin-frame">
      <header className="landing-topbar signin-topbar">
        <Link to="/" className="brand" aria-label="Kora home">
          <span className="brand__mark">K</span>
          <span className="brand__word">
            <span className="brand__name">Kora</span>
            <span className="brand__sub">Bank</span>
          </span>
        </Link>

        <div className="landing-topbar__actions">
          <Link to="/" className="landing-topbar__link">
            Overview
          </Link>
          <button type="button" className="btn btn--brass btn--sm" onClick={activateOpenAccount}>
            Open account
          </button>
        </div>
      </header>

      <main className="signin-center">
        <div className="signin-center__intro">
          <span className="portal-eyebrow">
            <Lock size={11} />
            Sanctum secured session
          </span>
          <h1 className="portal-hero-title" style={{ fontSize: 'clamp(34px, 4vw, 52px)' }}>
            Enter your ledger.
          </h1>
          <p className="portal-hero-sub" style={{ marginBottom: 0 }}>
            Sign in with your password and authenticator, or open a new Kora account in minutes.
          </p>
        </div>

        <div id="signin-portal">
          <AuthPortal mode={mode} onModeChange={setMode} redirect={search.redirect} />
        </div>

        <p className="portal-demo">
          Demo access · <span className="mono">ada@kora.ng</span> /{' '}
          <span className="mono">Password123!</span> / TOTP <span className="mono">000000</span>
        </p>
      </main>

      <footer className="signin-security-footer">
        <span className="mono">
          Protected by Sanctum token rotation · 1 Kobo ledger precision · SHA-256 audit log
        </span>
      </footer>
    </div>
  )
}
