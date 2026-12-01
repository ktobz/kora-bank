import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { fetchProfile } from './api'
import { setAuthUser } from '../../lib/auth'
import { queryKeys } from '../../lib/queryKeys'
import { STALE } from '../../lib/queryClient'

/** Profile and settings are cached for five minutes and shared across the app. */
export function useProfileQuery() {
  const query = useQuery({
    queryKey: queryKeys.profile,
    queryFn: fetchProfile,
    staleTime: STALE.profileAndSettings,
  })

  useEffect(() => {
    if (query.data?.user) setAuthUser(query.data.user)
  }, [query.data])

  return query
}
