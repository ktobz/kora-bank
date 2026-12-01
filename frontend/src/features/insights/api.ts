import { api } from '../../lib/api'
import type { Insights } from '../../types'

export function fetchInsights(range: number): Promise<{ insights: Insights }> {
  return api.get<{ insights: Insights }>('/insights', { range })
}
