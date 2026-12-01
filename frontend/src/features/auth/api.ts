import { api } from '../../lib/api'
import type { User } from '../../types'

export function fetchProfile(): Promise<{ user: User }> {
  return api.get<{ user: User }>('/auth/me')
}
