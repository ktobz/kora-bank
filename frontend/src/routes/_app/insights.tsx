import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { ArrowDownLeft, ArrowUpRight, BarChart3, PieChart, Sparkles } from 'lucide-react'
import { fetchInsights } from '../../features/insights/api'
import { validateInsightsSearch } from '../../lib/filters'
import { queryKeys } from '../../lib/queryKeys'
import { formatNaira } from '../../lib/money'
import { InsightsSkeleton } from '../../components/data/Skeletons'
import { EmptyState, ErrorState } from '../../components/ui/States'
import { PageHeader } from '../../components/ui/PageHeader'
import { Segmented } from '../../components/ui/Segmented'
import { Badge } from '../../components/ui/Badge'
import type { Insights } from '../../types'

export const Route = createFileRoute('/_app/insights')({
  validateSearch: validateInsightsSearch,
  component: InsightsPage,
})

function monthLabel(month: string): string {
  const date = new Date(`${month}-01T00:00:00Z`)
  return new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'UTC' }).format(date)
}

function InsightsPage() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const insights = useQuery({
    queryKey: queryKeys.insights(search.range),
    queryFn: () => fetchInsights(search.range),
    staleTime: 60_000,
  })

  if (insights.isPending) return <InsightsSkeleton />

  if (insights.isError || !insights.data) {
    return (
      <div className="content">
        <ErrorState
          title="Insights unavailable"
          message={insights.error instanceof Error ? insights.error.message : 'We could not compute insights.'}
          onRetry={() => void insights.refetch()}
        />
      </div>
    )
  }

  const data: Insights = insights.data.insights
  const hasActivity = data.totalSpendMinor > 0 || data.totalIncomeMinor > 0
  const maxMonthly = Math.max(
    1,
    ...data.monthly.flatMap((month) => [month.incomeMinor, month.spendMinor]),
  )
  const maxCategory = Math.max(1, ...data.byCategory.map((category) => category.amountMinor))
  const savingsRate =
    data.totalIncomeMinor > 0
      ? Math.max(0, Math.round(((data.totalIncomeMinor - data.totalSpendMinor) / data.totalIncomeMinor) * 100))
      : 0

  return (
    <div className="content">
      <PageHeader
        eyebrow="Money, understood"
        title="Where it goes."
        description="A calm read of your spending and income across Kora accounts, grouped by category and month."
        actions={
          <Segmented
            label="Insight range"
            value={String(search.range) as '7' | '30' | '90' | '365'}
            options={[
              { value: '7', label: '7D' },
              { value: '30', label: '30D' },
              { value: '90', label: '90D' },
              { value: '365', label: '1Y' },
            ]}
            onChange={(value) =>
              void navigate({
                search: { range: Number(value) as 7 | 30 | 90 | 365 },
                replace: true,
              })
            }
          />
        }
      />

      {!hasActivity ? (
        <div className="surface">
          <EmptyState
            title="Not enough movement yet"
            description="Insights appear after posted transactions. Pending holds and failed attempts are excluded."
            icon={<BarChart3 size={20} />}
          />
        </div>
      ) : (
        <>
          <div className="grid-4">
            <div className="stat-tile">
              <span className="stat-tile__label">Money in</span>
              <span className="stat-tile__value text-green">+{formatNaira(data.totalIncomeMinor, { decimals: 0 })}</span>
              <span className="tiny muted">Posted credits · {data.rangeDays} days</span>
            </div>
            <div className="stat-tile">
              <span className="stat-tile__label">Money out</span>
              <span className="stat-tile__value">−{formatNaira(data.totalSpendMinor, { decimals: 0 })}</span>
              <span className="tiny muted">Posted debits · excludes holds</span>
            </div>
            <div className="stat-tile">
              <span className="stat-tile__label">Net movement</span>
              <span className={`stat-tile__value ${data.netMinor >= 0 ? 'text-green' : 'text-red'}`}>
                {formatNaira(data.netMinor, { decimals: 0, signed: true })}
              </span>
              <span className="tiny muted">
                <Badge tone={savingsRate >= 20 ? 'success' : 'warning'}>{savingsRate}% retained</Badge>
              </span>
            </div>
            <div className="stat-tile stat-tile--stone">
              <span className="stat-tile__label">Average daily spend</span>
              <span className="stat-tile__value">{formatNaira(data.averageDailySpendMinor, { decimals: 0 })}</span>
              <span className="tiny muted">Across the selected range</span>
            </div>
          </div>

          <div className="grid-2">
            <section className="surface surface--pad stack">
              <div className="row-between">
                <div>
                  <h2 className="section-title">Income vs spend</h2>
                  <p className="hint">Last six months</p>
                </div>
                <div className="legend">
                  <span className="legend__item">
                    <span className="legend__swatch" style={{ background: 'var(--navy)' }} /> In
                  </span>
                  <span className="legend__item">
                    <span className="legend__swatch" style={{ background: 'var(--brass)' }} /> Out
                  </span>
                </div>
              </div>
              <div className="chart">
                {data.monthly.map((month) => (
                  <div className="chart__col" key={month.month}>
                    <div className="chart__bars">
                      <div
                        className="chart__bar chart__bar--income"
                        style={{ height: `${Math.max(2, (month.incomeMinor / maxMonthly) * 100)}%` }}
                        title={`Income ${formatNaira(month.incomeMinor)}`}
                      />
                      <div
                        className="chart__bar chart__bar--spend"
                        style={{ height: `${Math.max(2, (month.spendMinor / maxMonthly) * 100)}%` }}
                        title={`Spend ${formatNaira(month.spendMinor)}`}
                      />
                    </div>
                    <span className="chart__label">{monthLabel(month.month)}</span>
                  </div>
                ))}
              </div>
              <div className="note-box">
                <Sparkles size={15} />
                <span>
                  {data.netMinor >= 0
                    ? 'You retained more than you spent in this window. Consider moving the surplus into Kora Reserve at 8.5% p.a.'
                    : 'Spending outpaced income in this window. Review the largest categories below.'}
                </span>
              </div>
            </section>

            <section className="surface surface--pad stack">
              <div className="row-between">
                <div>
                  <h2 className="section-title">By category</h2>
                  <p className="hint">Posted debits</p>
                </div>
                <PieChart size={17} style={{ color: 'var(--brass-deep)' }} />
              </div>
              <div className="category-bars">
                {data.byCategory.slice(0, 8).map((category) => (
                  <div className="category-bar" key={category.category}>
                    <div className="category-bar__head">
                      <span style={{ textTransform: 'capitalize' }}>
                        {category.category.replace(/_/g, ' ')}
                      </span>
                      <span className="tnum">{formatNaira(category.amountMinor, { decimals: 0 })}</span>
                    </div>
                    <div className="category-bar__track">
                      <div
                        className="category-bar__fill"
                        style={{ width: `${Math.max(3, (category.amountMinor / maxCategory) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <div className="grid-2">
            <section className="surface surface--pad stack">
              <div className="row-between">
                <h2 className="section-title">Frequent counterparties</h2>
                <Badge tone="neutral">Top 5</Badge>
              </div>
              {data.topCounterparties.length === 0 ? (
                <p className="small muted">No named counterparties in this range.</p>
              ) : (
                <div className="stack-sm">
                  {data.topCounterparties.map((party, index) => (
                    <div key={party.name} className="row-between" style={{ padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                      <div className="row" style={{ gap: 10 }}>
                        <span className="avatar avatar--stone" style={{ width: 28, height: 28, fontSize: 10 }}>
                          {index + 1}
                        </span>
                        <div>
                          <div style={{ fontSize: 12.5, fontWeight: 600 }}>{party.name}</div>
                          <div className="tiny muted">{party.count} payments</div>
                        </div>
                      </div>
                      <span className="tnum" style={{ fontSize: 12, fontWeight: 600 }}>
                        {formatNaira(party.amountMinor, { decimals: 0 })}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="surface surface--pad stack">
              <h2 className="section-title">Reading this safely</h2>
              <div className="stack-sm">
                <div className="row" style={{ gap: 9 }}>
                  <span className="icon-circle icon-circle--sm icon-circle--credit">
                    <ArrowDownLeft size={14} />
                  </span>
                  <span className="small muted">Credits increase income; pending credits are excluded until posted.</span>
                </div>
                <div className="row" style={{ gap: 9 }}>
                  <span className="icon-circle icon-circle--sm">
                    <ArrowUpRight size={14} />
                  </span>
                  <span className="small muted">Debits include fees and card purchases once posted.</span>
                </div>
                <div className="row" style={{ gap: 9 }}>
                  <span className="icon-circle icon-circle--sm">
                    <BarChart3 size={14} />
                  </span>
                  <span className="small muted">
                    Failed and reversed transactions never contribute to insights.
                  </span>
                </div>
              </div>
              <div className="hash-box">
                <Sparkles size={15} />
                <span className="tiny" style={{ color: 'var(--slate)' }}>
                  All figures are computed from the append-only ledger on the server, in integer kobo, then
                  formatted in Naira for this view.
                </span>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  )
}
