import { useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useNavigate, useRouterState } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowUpRight,
  Bell,
  CreditCard,
  FileText,
  LayoutGrid,
  LogOut,
  Send,
  Settings,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react'
import { signOut, useAuth } from '../../lib/auth'
import { queryClient, STALE } from '../../lib/queryClient'
import { queryKeys } from '../../lib/queryKeys'
import { useOnlineStatus } from '../../hooks/useOnlineStatus'
import { formatDate } from '../../lib/dates'
import { fetchUnreadCount } from '../../features/notifications/api'
import { NotificationsDrawer } from './NotificationsDrawer'

const NAV_ITEMS = [
  { to: '/overview', label: 'Overview', icon: LayoutGrid },
  { to: '/transfers', label: 'Transfers', icon: Send },
  { to: '/cards', label: 'Cards', icon: CreditCard },
  { to: '/statements', label: 'Statements', icon: FileText },
  { to: '/insights', label: 'Insights', icon: TrendingUp },
  { to: '/settings', label: 'Settings', icon: Settings },
] as const

function titleFor(pathname: string): string {
  if (pathname.startsWith('/overview')) return 'Overview'
  if (pathname.startsWith('/accounts/')) return 'Account detail'
  if (pathname.startsWith('/transfers/')) return 'Transfer detail'
  if (pathname.startsWith('/transfers')) return 'Transfers'
  if (pathname.startsWith('/cards')) return 'Cards & controls'
  if (pathname.startsWith('/statements')) return 'Statements'
  if (pathname.startsWith('/insights')) return 'Insights'
  if (pathname.startsWith('/settings')) return 'Settings & security'
  return 'Kora'
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const navigate = useNavigate()
  const { user } = useAuth()
  const online = useOnlineStatus()
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)

  const unread = useQuery({
    queryKey: queryKeys.unreadCount,
    queryFn: fetchUnreadCount,
    staleTime: STALE.balancesAndStatus,
  })


  const handleSignOut = async () => {
    setSigningOut(true)
    try {
      await signOut()
      queryClient.clear()
      await navigate({ to: '/sign-in' })
    } finally {
      setSigningOut(false)
    }
  }

  const unreadCount = unread.data?.unreadCount ?? 0
  const needsVerification = user && user.kycStatus !== 'verified'

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link to="/overview" className="brand" aria-label="Kora home">
          <span className="brand__mark">K</span>
          <span className="brand__word">
            <span className="brand__name">Kora</span>
            <span className="brand__sub">Bank</span>
          </span>
        </Link>

        <nav className="nav" aria-label="Primary">
          <span className="eyebrow nav__label">Banking</span>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            const active = item.to === '/transfers' ? pathname.startsWith('/transfers') : pathname.startsWith(item.to)

            return (
              <Link key={item.to} to={item.to} className="nav__item" data-status={active ? 'active' : undefined}>
                <Icon size={17} strokeWidth={1.8} />
                <span>{item.label}</span>
                {item.to === '/settings' && needsVerification ? <span className="nav__badge">!</span> : null}
              </Link>
            )
          })}
        </nav>

        <div className="sidebar__footer">
          <div className="sidebar__secure">
            <ShieldCheck size={16} />
            <div>
              <div style={{ fontSize: 11.5, fontWeight: 600 }}>Secured by Kora</div>
              <div style={{ fontSize: 10.5, color: 'var(--slate)', marginTop: 2 }}>
                2FA · device trust · audit chain
              </div>
            </div>
          </div>

          <div className="sidebar__user">
            <span className="avatar" aria-hidden>
              {user?.initials ?? 'KO'}
            </span>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontSize: 12.5, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {user?.name ?? 'Kora customer'}
              </div>
              <div style={{ fontSize: 10.5, color: 'var(--slate)' }}>Tier {user?.kycTier ?? 0} verified</div>
            </div>
            <button
              type="button"
              className="icon-btn"
              style={{ width: 32, height: 32, border: 'none', background: 'transparent' }}
              onClick={handleSignOut}
              disabled={signingOut}
              aria-label="Sign out"
            >
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </aside>

      <div className="main">
        <div className="mobile-nav">
          <Link to="/overview" className="brand" aria-label="Kora home">
            <span className="brand__mark" style={{ width: 30, height: 30, fontSize: 19 }}>
              K
            </span>
            <span className="brand__name" style={{ fontSize: 22 }}>
              Kora
            </span>
          </Link>
          <div className="mobile-nav__links">
            {NAV_ITEMS.slice(0, 5).map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="mobile-nav__link"
                data-status={pathname.startsWith(item.to) ? 'active' : undefined}
              >
                {item.label}
              </Link>
            ))}
          </div>
          <Link to="/settings" search={{ tab: 'profile' }} className="icon-btn" aria-label="Settings">
            <Settings size={16} />
          </Link>
        </div>

        <header className="topbar">
          <div className="topbar__crumbs">
            <span>Kora</span>
            <span aria-hidden>/</span>
            <span className="topbar__title">{titleFor(pathname)}</span>
          </div>
          <div className="topbar__actions">
            <span className="status-dot" title={`${formatDate(new Date())} · West Africa Time`}>
              WAT · {online ? 'Live' : 'Offline'}
            </span>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setNotificationsOpen(true)}
              aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
            >
              <Bell size={17} />
              {unreadCount > 0 ? <span className="icon-btn__count">{unreadCount > 9 ? '9+' : unreadCount}</span> : null}
            </button>
            <Link to="/transfers" className="btn btn--primary btn--sm" aria-label="Send money">
              <ArrowUpRight size={15} />
              Send
            </Link>
          </div>
        </header>


        {needsVerification ? (
          <div style={{ padding: '16px clamp(20px,4vw,42px) 0' }}>
            <div className="verification-banner">
              <ShieldCheck size={18} style={{ color: 'var(--brass-deep)' }} />
              <div style={{ flex: 1 }}>
                <strong>Finish verifying your identity.</strong> Complete BVN, ID and liveness checks to
                unlock full transfer limits.
              </div>
              <Link to="/onboarding" className="btn btn--secondary btn--sm">
                Continue verification
              </Link>
            </div>
          </div>
        ) : null}

        {children}

        <div style={{ padding: '0 clamp(20px,4vw,42px) 30px', color: 'var(--slate-light)', fontSize: 10.5 }}>
          <span className="mono">KORA MFB · LICENSED BY THE CBN</span> · All timestamps shown in West
          Africa Time (UTC+1).
        </div>
      </div>

      <NotificationsDrawer open={notificationsOpen} onClose={() => setNotificationsOpen(false)} />
    </div>
  )
}
