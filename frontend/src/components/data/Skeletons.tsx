import { Skeleton, SkeletonCircle, SkeletonText } from '../ui/Skeleton'

export function TransactionRowsSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div>
      {Array.from({ length: rows }, (_, index) => (
        <div className="skeleton-row" key={index}>
          <SkeletonCircle size={38} />
          <div style={{ flex: 1 }} className="skeleton-stack">
            <Skeleton height={12} width={`${52 + ((index * 9) % 28)}%`} />
            <Skeleton height={10} width={`${34 + ((index * 7) % 22)}%`} />
          </div>
          <div className="skeleton-stack" style={{ alignItems: 'flex-end', width: 110 }}>
            <Skeleton height={12} width={88} />
            <Skeleton height={9} width={52} />
          </div>
        </div>
      ))}
    </div>
  )
}

export function AccountCardsSkeleton({ count = 2 }: { count?: number }) {
  return (
    <div className="grid-2">
      {Array.from({ length: count }, (_, index) => (
        <div className="account-card" key={index}>
          <div className="row-between">
            <div className="skeleton-stack">
              <Skeleton height={9} width={64} />
              <Skeleton height={14} width={140} />
              <Skeleton height={9} width={96} />
            </div>
            <SkeletonCircle size={30} />
          </div>
          <Skeleton height={32} width="62%" />
          <div className="row-between">
            <Skeleton height={9} width={90} />
            <Skeleton height={9} width={60} />
          </div>
        </div>
      ))}
    </div>
  )
}

export function BalanceHeroSkeleton() {
  return (
    <div className="balance-hero">
      <div className="row-between">
        <div className="skeleton-stack" style={{ width: '55%' }}>
          <Skeleton height={10} width={130} style={{ background: 'rgba(255,255,255,0.14)' }} />
          <Skeleton height={11} width={180} style={{ background: 'rgba(255,255,255,0.1)' }} />
        </div>
        <Skeleton height={24} width={90} style={{ background: 'rgba(255,255,255,0.12)' }} />
      </div>
      <Skeleton height={54} width="68%" style={{ background: 'rgba(255,255,255,0.16)' }} />
      <div className="row-wrap" style={{ gap: 26 }}>
        <Skeleton height={30} width={110} style={{ background: 'rgba(255,255,255,0.1)' }} />
        <Skeleton height={30} width={110} style={{ background: 'rgba(255,255,255,0.1)' }} />
        <Skeleton height={30} width={110} style={{ background: 'rgba(255,255,255,0.1)' }} />
      </div>
      <div className="row-wrap">
        <Skeleton height={44} width={150} style={{ background: 'rgba(255,255,255,0.16)' }} />
        <Skeleton height={44} width={130} style={{ background: 'rgba(255,255,255,0.1)' }} />
      </div>
    </div>
  )
}

export function OverviewSkeleton() {
  return (
    <div className="content" aria-busy="true">
      <div className="row-between">
        <div className="skeleton-stack" style={{ width: 320 }}>
          <Skeleton height={10} width={120} />
          <Skeleton height={32} width={260} />
        </div>
        <Skeleton height={42} width={160} />
      </div>
      <div className="grid-main">
        <div className="stack-lg">
          <BalanceHeroSkeleton />
          <AccountCardsSkeleton />
          <div className="card">
            <div className="card-head">
              <Skeleton height={16} width={140} />
              <Skeleton height={12} width={70} />
            </div>
            <TransactionRowsSkeleton rows={6} />
          </div>
        </div>
        <div className="stack">
          <div className="surface surface--pad stack">
            <Skeleton height={14} width={120} />
            <Skeleton height={54} width="80%" />
            <SkeletonText lines={2} />
          </div>
          <div className="surface surface--pad stack">
            {Array.from({ length: 4 }, (_, index) => (
              <div className="row" key={index}>
                <SkeletonCircle size={32} />
                <div style={{ flex: 1 }} className="skeleton-stack">
                  <Skeleton height={11} width="70%" />
                  <Skeleton height={9} width="45%" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export function AccountDetailSkeleton() {
  return (
    <div className="content" aria-busy="true">
      <div className="skeleton-stack" style={{ width: 200 }}>
        <Skeleton height={10} width={90} />
        <Skeleton height={40} width={260} />
      </div>
      <div className="account-head">
        <div className="skeleton-stack" style={{ width: 300 }}>
          <Skeleton height={12} width={100} />
          <Skeleton height={50} width={280} />
          <Skeleton height={10} width={150} />
        </div>
        <div className="row" style={{ gap: 26 }}>
          <Skeleton height={34} width={90} />
          <Skeleton height={34} width={90} />
          <Skeleton height={34} width={90} />
        </div>
      </div>
      <div className="card">
        <div className="filter-bar">
          <Skeleton height={40} width={220} />
          <Skeleton height={40} width={120} />
          <Skeleton height={40} width={120} />
          <Skeleton height={40} width={120} />
        </div>
        <TransactionRowsSkeleton rows={8} />
      </div>
    </div>
  )
}

export function TransferSkeleton() {
  return (
    <div className="content" aria-busy="true">
      <div className="skeleton-stack" style={{ width: 280 }}>
        <Skeleton height={10} width={100} />
        <Skeleton height={36} width={240} />
      </div>
      <div className="row">
        <Skeleton height={28} width={120} />
        <Skeleton height={28} width={120} />
        <Skeleton height={28} width={120} />
      </div>
      <div className="transfer-layout">
        <div className="surface surface--pad stack">
          <Skeleton height={16} width={160} />
          <Skeleton height={46} width="100%" />
          <div className="grid-2">
            <Skeleton height={46} />
            <Skeleton height={46} />
          </div>
          <Skeleton height={74} width="100%" />
          <Skeleton height={46} width="100%" />
          <Skeleton height={48} width="100%" />
        </div>
        <div className="transfer-side">
          <div className="surface surface--pad stack">
            <Skeleton height={12} width={100} />
            <Skeleton height={28} width="70%" />
            <SkeletonText lines={3} />
          </div>
        </div>
      </div>
    </div>
  )
}

export function TransferDetailSkeleton() {
  return (
    <div className="content" aria-busy="true">
      <div className="row-between">
        <div className="skeleton-stack" style={{ width: 280 }}>
          <Skeleton height={10} width={110} />
          <Skeleton height={36} width={220} />
        </div>
        <Skeleton height={28} width={100} />
      </div>
      <div className="grid-aside">
        <div className="surface surface--pad stack-lg">
          <div className="skeleton-stack">
            <Skeleton height={10} width={100} />
            <Skeleton height={52} width="55%" />
            <Skeleton height={12} width={170} />
          </div>
          <Skeleton height={200} width="100%" />
          <Skeleton height={48} width="100%" />
        </div>
        <div className="surface surface--pad stack">
          <Skeleton height={14} width={120} />
          <SkeletonText lines={5} />
        </div>
      </div>
    </div>
  )
}

export function CardsSkeleton() {
  return (
    <div className="content" aria-busy="true">
      <div className="skeleton-stack" style={{ width: 280 }}>
        <Skeleton height={10} width={100} />
        <Skeleton height={36} width={220} />
      </div>
      <div className="cards-grid">
        {[0, 1].map((index) => (
          <div key={index} className="payment-card">
            <div className="row-between">
              <div className="skeleton-stack">
                <Skeleton height={18} width={90} style={{ background: 'rgba(255,255,255,0.18)' }} />
                <Skeleton height={8} width={60} style={{ background: 'rgba(255,255,255,0.12)' }} />
              </div>
              <Skeleton height={28} width={38} style={{ background: 'rgba(255,255,255,0.15)' }} />
            </div>
            <Skeleton height={16} width="70%" style={{ background: 'rgba(255,255,255,0.2)' }} />
            <div className="row-between">
              <Skeleton height={20} width={120} style={{ background: 'rgba(255,255,255,0.12)' }} />
              <Skeleton height={20} width={40} style={{ background: 'rgba(255,255,255,0.12)' }} />
            </div>
          </div>
        ))}
      </div>
      <div className="grid-2">
        {[0, 1].map((index) => (
          <div key={index} className="surface surface--pad stack">
            <Skeleton height={14} width={140} />
            <Skeleton height={46} width="100%" />
            <Skeleton height={46} width="100%" />
            <Skeleton height={46} width="100%" />
          </div>
        ))}
      </div>
    </div>
  )
}

export function StatementsSkeleton() {
  return (
    <div className="content" aria-busy="true">
      <div className="skeleton-stack" style={{ width: 300 }}>
        <Skeleton height={10} width={110} />
        <Skeleton height={36} width={240} />
      </div>
      <div className="card">
        <div className="card-head">
          <Skeleton height={16} width={150} />
          <Skeleton height={36} width={130} />
        </div>
        {Array.from({ length: 5 }, (_, index) => (
          <div className="statement-row" key={index}>
            <SkeletonCircle size={38} />
            <div className="skeleton-stack" style={{ flex: 1 }}>
              <Skeleton height={14} width={140} />
              <Skeleton height={10} width={200} />
            </div>
            <Skeleton height={32} width={110} />
          </div>
        ))}
      </div>
    </div>
  )
}

export function InsightsSkeleton() {
  return (
    <div className="content" aria-busy="true">
      <div className="skeleton-stack" style={{ width: 300 }}>
        <Skeleton height={10} width={90} />
        <Skeleton height={36} width={220} />
      </div>
      <div className="grid-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div className="stat-tile" key={index}>
            <Skeleton height={9} width={80} />
            <Skeleton height={28} width="70%" />
          </div>
        ))}
      </div>
      <div className="grid-2">
        {[0, 1].map((index) => (
          <div key={index} className="surface surface--pad stack">
            <Skeleton height={14} width={150} />
            <Skeleton height={190} width="100%" />
          </div>
        ))}
      </div>
    </div>
  )
}

export function SettingsSkeleton() {
  return (
    <div className="content" aria-busy="true">
      <div className="skeleton-stack" style={{ width: 260 }}>
        <Skeleton height={10} width={90} />
        <Skeleton height={36} width={200} />
      </div>
      <div className="settings-layout">
        <div className="skeleton-stack">
          {Array.from({ length: 5 }, (_, index) => (
            <Skeleton height={32} width="80%" key={index} />
          ))}
        </div>
        <div className="surface surface--pad stack">
          <Skeleton height={18} width={180} />
          <div className="grid-2">
            <Skeleton height={46} />
            <Skeleton height={46} />
          </div>
          <Skeleton height={46} width="100%" />
          <Skeleton height={46} width="100%" />
          <Skeleton height={44} width={160} />
        </div>
      </div>
    </div>
  )
}
