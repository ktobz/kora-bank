import { useEffect } from 'react'
import { Link, Outlet, createRootRoute, useRouter } from '@tanstack/react-router'
import type { ErrorComponentProps } from '@tanstack/react-router'
import { ToastProvider, useToast } from '../components/ui/Toast'
import { ErrorState, OfflineBanner } from '../components/ui/States'
import { Button } from '../components/ui/Button'
import { clearAuth } from '../lib/auth'
import { queryClient } from '../lib/queryClient'
import { useOnlineStatus } from '../hooks/useOnlineStatus'

function RootFrame() {
  const router = useRouter()
  const toast = useToast()
  const online = useOnlineStatus()

  useEffect(() => {
    const handleUnauthorized = () => {
      const current = router.state.location
      clearAuth()
      queryClient.clear()
      toast.info('Session expired', 'Please sign in again to continue.')
      void router.navigate({
        to: '/sign-in',
        search: { redirect: current.pathname },
        replace: true,
      })
    }

    window.addEventListener('kora:unauthorized', handleUnauthorized)
    return () => window.removeEventListener('kora:unauthorized', handleUnauthorized)
  }, [router, toast])

  return (
    <>
      {!online ? (
        <div
          style={{
            position: 'fixed',
            top: 12,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 95,
            width: 'min(680px, calc(100vw - 24px))',
            boxShadow: 'var(--shadow-float)',
          }}
        >
          <OfflineBanner />
        </div>
      ) : null}
      <Outlet />
    </>
  )
}

function RootLayout() {
  return (
    <ToastProvider>
      <RootFrame />
    </ToastProvider>
  )
}

function RootError({ error, reset }: ErrorComponentProps) {
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24 }}>
      <div className="surface surface--pad" style={{ maxWidth: 520, width: '100%' }}>
        <ErrorState
          title="Kora hit an unexpected error"
          message={error instanceof Error ? error.message : 'Please refresh the page to continue.'}
          onRetry={reset}
        />
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 8 }}>
          <Link to="/">
            <Button variant="ghost" size="sm">
              Return home
            </Button>
          </Link>
        </div>
      </div>
    </div>
  )
}

function NotFound() {
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24 }}>
      <div style={{ textAlign: 'center', maxWidth: 440 }}>
        <div className="eyebrow">404 — Not found</div>
        <h1 className="display-title" style={{ marginTop: 10 }}>
          This page isn’t in the ledger.
        </h1>
        <p className="muted" style={{ marginTop: 12, fontSize: 14 }}>
          The route you followed does not exist. Your accounts are untouched.
        </p>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 22 }}>
          <Link to="/overview">
            <Button>Back to overview</Button>
          </Link>
          <Link to="/">
            <Button variant="secondary">Home</Button>
          </Link>
        </div>
      </div>
    </div>
  )
}

export const Route = createRootRoute({
  component: RootLayout,
  errorComponent: RootError,
  notFoundComponent: NotFound,
})
