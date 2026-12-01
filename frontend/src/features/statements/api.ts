import { api, downloadFile } from '../../lib/api'
import type { Statement } from '../../types'

export function fetchStatements(): Promise<{ statements: Statement[] }> {
  return api.get<{ statements: Statement[] }>('/statements')
}

export function requestStatement(payload: {
  accountId: string
  period: string
}): Promise<{ statement: Statement }> {
  return api.post<{ statement: Statement }>('/statements', payload)
}

export function fetchStatementDownloadUrl(
  statementId: string,
): Promise<{ url: string; expiresAt: string; sha256: string }> {
  return api.post<{ url: string; expiresAt: string; sha256: string }>(
    `/statements/${statementId}/download-url`,
  )
}

export function exportStatement(statementId: string, period: string, format: 'csv' | 'ofx'): Promise<void> {
  return downloadFile(
    `/statements/${statementId}/export?format=${format}`,
    `kora-statement-${period}.${format}`,
  )
}
