import { statusLabel, statusTone } from '../../lib/status'
import { Badge } from './Badge'

export function StatusBadge({ status, dot = true }: { status: string | null | undefined; dot?: boolean }) {
  return (
    <Badge tone={statusTone(status)} dot={dot}>
      {statusLabel(status)}
    </Badge>
  )
}
