import { useEffect, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useForm } from '@tanstack/react-form'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Bell,
  CheckCircle2,
  History,
  Laptop,
  LogOut,
  ShieldCheck,
  Smartphone,
  UserRound,
} from 'lucide-react'
import { validateSettingsSearch } from '../../lib/filters'
import type { SettingsTab } from '../../lib/filters'
import type { User } from '../../types'
import { setAuthUser } from '../../lib/auth'
import { queryKeys } from '../../lib/queryKeys'
import { STALE } from '../../lib/queryClient'
import { formatDateTime } from '../../lib/dates'
import { humanize } from '../../lib/format'
import { ApiError } from '../../lib/api'
import {
  disableTwoFactor,
  enableTwoFactor,
  fetchAuditLogs,
  fetchSettings,
  revokeDevice,
  revokeOtherSessions,
  setupTwoFactor,
  updateDeviceTrust,
  updatePreferences,
  updateProfile,
} from '../../features/settings/api'
import { SettingsSkeleton } from '../../components/data/Skeletons'
import { EmptyState, ErrorState } from '../../components/ui/States'
import { PageHeader } from '../../components/ui/PageHeader'
import { Button } from '../../components/ui/Button'
import { Badge } from '../../components/ui/Badge'
import { Switch } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { CopyField } from '../../components/ui/CopyField'
import { useToast } from '../../components/ui/Toast'
import { Field, TextInput } from '../../components/ui/Field'

export const Route = createFileRoute('/_app/settings')({
  validateSearch: validateSettingsSearch,
  component: SettingsPage,
})

const TABS: { id: SettingsTab; label: string; icon: typeof UserRound }[] = [
  { id: 'profile', label: 'Profile', icon: UserRound },
  { id: 'security', label: 'Security', icon: ShieldCheck },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'devices', label: 'Devices', icon: Smartphone },
  { id: 'audit', label: 'Audit log', icon: History },
]

const NOTIFICATION_ROWS: { key: string; title: string; description: string }[] = [
  { key: 'email', title: 'Email receipts', description: 'Transfer receipts and monthly statements by email.' },
  { key: 'push', title: 'Push alerts', description: 'Real-time alerts on your signed-in devices.' },
  { key: 'sms', title: 'SMS alerts', description: 'Fallback SMS for high-value movement.' },
  { key: 'transactions', title: 'Transaction activity', description: 'Credits, debits, holds and reversals.' },
  { key: 'security', title: 'Security alerts', description: 'New devices, freezes and 2FA changes.' },
  { key: 'marketing', title: 'Product news', description: 'Occasional notes about new Kora features.' },
]

function SettingsPage() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const client = useQueryClient()
  const toast = useToast()

  const settings = useQuery({
    queryKey: queryKeys.settings,
    queryFn: fetchSettings,
    staleTime: STALE.profileAndSettings,
  })

  const [otpOpen, setOtpOpen] = useState(false)
  const [disableOpen, setDisableOpen] = useState(false)

  const audit = useQuery({
    queryKey: queryKeys.auditLogs,
    queryFn: fetchAuditLogs,
    enabled: search.tab === 'audit',
  })

  const setup = useMutation({
    mutationFn: setupTwoFactor,
    onSuccess: () => setOtpOpen(true),
    onError: (error) =>
      toast.error('Could not start 2FA setup', error instanceof Error ? error.message : 'Try again.'),
  })

  const profile = settings.data?.profile

  const notifyLocal = useNotificationsState(profile, () => {
    void client.invalidateQueries({ queryKey: queryKeys.settings })
  })

  const trustDevice = useMutation({
    mutationFn: (payload: { id: string; trusted: boolean }) =>
      updateDeviceTrust(payload.id, payload.trusted),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: queryKeys.settings })
      toast.success('Device updated', 'Trusted devices can skip extra step-up checks.')
    },
    onError: (error) =>
      toast.error('Could not update device', error instanceof Error ? error.message : 'Try again.'),
  })

  const removeDevice = useMutation({
    mutationFn: revokeDevice,
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: queryKeys.settings })
      toast.success('Device signed out', 'Its refresh token has been revoked.')
    },
    onError: (error) =>
      toast.error('Could not revoke device', error instanceof Error ? error.message : 'Try again.'),
  })

  const revokeSessions = useMutation({
    mutationFn: revokeOtherSessions,
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: queryKeys.settings })
      toast.success('Sessions revoked', 'All other refresh tokens are now invalid.')
    },
    onError: (error) =>
      toast.error('Could not revoke sessions', error instanceof Error ? error.message : 'Try again.'),
  })

  if (settings.isPending) return <SettingsSkeleton />

  if (settings.isError || !settings.data) {
    return (
      <div className="content">
        <ErrorState
          title="Settings unavailable"
          message={settings.error instanceof Error ? settings.error.message : 'We could not load your settings.'}
          onRetry={() => void settings.refetch()}
        />
      </div>
    )
  }

  const data = settings.data
  const notifications = notifyLocal.values

  return (
    <div className="content">
      <PageHeader
        eyebrow="Settings & security"
        title="Your controls."
        description="Identity, devices and notification preferences. Security changes are written to an append-only audit log."
        actions={
          <Badge tone={profile?.twoFactorEnabled ? 'success' : 'warning'} dot>
            {profile?.twoFactorEnabled ? '2FA enabled' : '2FA required soon'}
          </Badge>
        }
      />

      <div className="settings-layout">
        <nav className="settings-nav" aria-label="Settings sections">
          {TABS.map((tab) => {
            const Icon = tab.icon
            return (
              <button
                key={tab.id}
                type="button"
                className="settings-nav__item"
                data-active={search.tab === tab.id}
                onClick={() => void navigate({ search: { tab: tab.id }, replace: true })}
              >
                <Icon size={15} />
                {tab.label}
              </button>
            )
          })}
        </nav>

        <div className="stack-lg">
          {search.tab === 'profile' ? (
            <ProfilePanel
              profile={data.profile}
              onSaved={(next) => {
                setAuthUser(next)
                void client.invalidateQueries({ queryKey: queryKeys.settings })
                toast.success('Profile saved', 'Your details have been updated.')
              }}
              onError={(message) => toast.error('Profile update failed', message)}
            />
          ) : null}

          {search.tab === 'security' ? (
            <section className="surface surface--pad stack">
              <div>
                <h2 className="display-md">Security</h2>
                <p className="hint">Short-lived tokens, rotating refresh credentials and device trust.</p>
              </div>

              <div className="settings-row">
                <div className="settings-row__main">
                  <span className="settings-row__title">Two-factor authentication</span>
                  <span className="settings-row__desc">
                    {data.security.twoFactorEnabled
                      ? 'Enabled. A TOTP code is required after every password sign-in.'
                      : 'Add a second factor to protect your accounts.'}
                  </span>
                </div>
                {data.security.twoFactorEnabled ? (
                  <div className="row" style={{ gap: 8 }}>
                    <Badge tone="success" dot>Enabled</Badge>
                    <Button variant="secondary" size="sm" onClick={() => setDisableOpen(true)}>
                      Disable
                    </Button>
                  </div>
                ) : (
                  <Button
                    size="sm"
                    loading={setup.isPending}
                    onClick={() => setup.mutate()}
                    iconLeft={<ShieldCheck size={14} />}
                  >
                    Set up 2FA
                  </Button>
                )}
              </div>

              <div className="settings-row">
                <div className="settings-row__main">
                  <span className="settings-row__title">Active sessions</span>
                  <span className="settings-row__desc">
                    {data.security.activeSessions} refresh token
                    {data.security.activeSessions === 1 ? '' : 's'} currently valid.
                  </span>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  loading={revokeSessions.isPending}
                  onClick={() => revokeSessions.mutate()}
                  iconLeft={<LogOut size={14} />}
                >
                  Sign out others
                </Button>
              </div>

              <div className="settings-row">
                <div className="settings-row__main">
                  <span className="settings-row__title">Last sign in</span>
                  <span className="settings-row__desc tnum">
                    {data.security.lastLoginAt ? formatDateTime(data.security.lastLoginAt) : '—'}
                  </span>
                </div>
                <Badge tone="neutral">WAT</Badge>
              </div>

              <div className="settings-row">
                <div className="settings-row__main">
                  <span className="settings-row__title">Audit chain</span>
                  <span className="settings-row__desc">
                    Every sensitive action is hash-chained. Editing any entry breaks verification.
                  </span>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => void navigate({ search: { tab: 'audit' }, replace: true })}
                  iconRight={<History size={14} />}
                >
                  Open audit log
                </Button>
              </div>

              <div className="note-box">
                <ShieldCheck size={15} />
                <span>
                  Access tokens expire after 15 minutes; refresh tokens rotate on every use. Reuse of an
                  old refresh token revokes the family.
                </span>
              </div>
            </section>
          ) : null}

          {search.tab === 'notifications' ? (
            <section className="surface surface--pad stack">
              <div>
                <h2 className="display-md">Notifications</h2>
                <p className="hint">Choose how Kora reaches you. Security alerts should stay on.</p>
              </div>
              {NOTIFICATION_ROWS.map((row) => (
                <div className="settings-row" key={row.key}>
                  <div className="settings-row__main">
                    <span className="settings-row__title">{row.title}</span>
                    <span className="settings-row__desc">{row.description}</span>
                  </div>
                  <Switch
                    checked={notifications[row.key] ?? true}
                    disabled={row.key === 'security' || notifyLocal.saving}
                    onChange={(value) => notifyLocal.toggle(row.key, value)}
                    ariaLabel={row.title}
                  />
                </div>
              ))}
              <div className="note-box">
                <Bell size={15} />
                <span>Transactional receipts and security alerts cannot be fully disabled.</span>
              </div>
            </section>
          ) : null}

          {search.tab === 'devices' ? (
            <section className="surface surface--pad stack">
              <div>
                <h2 className="display-md">Devices</h2>
                <p className="hint">Trusted devices are remembered; revoking one invalidates its refresh tokens.</p>
              </div>
              {data.devices.length === 0 ? (
                <EmptyState title="No devices" description="Sign in on a device to see it here." icon={<Laptop size={20} />} />
              ) : (
                data.devices.map((device) => (
                  <div className="device-row" key={device.id}>
                    <span className="icon-circle">
                      {device.platform?.toLowerCase().includes('ios') || device.platform?.toLowerCase().includes('android') ? (
                        <Smartphone size={17} />
                      ) : (
                        <Laptop size={17} />
                      )}
                    </span>
                    <div className="device-row__main">
                      <span className="device-row__name">
                        {device.name}
                        {device.trusted ? <Badge tone="success">Trusted</Badge> : <Badge tone="warning">Unverified</Badge>}
                      </span>
                      <span className="device-row__meta">
                        {device.platform ?? 'Web'} · Last seen{' '}
                        {device.lastSeenAt ? formatDateTime(device.lastSeenAt) : '—'}
                      </span>
                    </div>
                    <div className="row" style={{ gap: 8 }}>
                      <Switch
                        checked={device.trusted}
                        onChange={(value) => trustDevice.mutate({ id: device.id, trusted: value })}
                        disabled={trustDevice.isPending}
                        ariaLabel={`Trust ${device.name}`}
                      />
                      <Button
                        variant="ghost"
                        size="sm"
                        loading={removeDevice.isPending}
                        onClick={() => removeDevice.mutate(device.id)}
                      >
                        Revoke
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </section>
          ) : null}

          {search.tab === 'audit' ? (
            <section className="surface surface--pad stack">
              <div className="row-between">
                <div>
                  <h2 className="display-md">Audit log</h2>
                  <p className="hint">The latest 50 security-relevant actions on your profile.</p>
                </div>
                {audit.data ? (
                  <Badge tone={audit.data.chainValid ? 'success' : 'danger'} dot>
                    {audit.data.chainValid ? 'Chain verified' : 'Chain broken'}
                  </Badge>
                ) : null}
              </div>

              {audit.isPending ? (
                <div className="skeleton-stack">
                  {[0, 1, 2, 3, 4].map((index) => (
                    <span key={index} className="skeleton skeleton--text" style={{ width: '100%' }} />
                  ))}
                </div>
              ) : audit.isError ? (
                <ErrorState
                  title="Audit log unavailable"
                  message="We could not load your audit trail."
                  onRetry={() => void audit.refetch()}
                />
              ) : (audit.data?.auditLogs.length ?? 0) === 0 ? (
                <EmptyState
                  title="No audit entries"
                  description="Security-relevant actions will be recorded here."
                  icon={<History size={20} />}
                />
              ) : (
                <div>
                  {audit.data?.auditLogs.map((log) => (
                    <div className="audit-row" key={log.id}>
                      <span className="mono tiny muted">
                        {log.createdAt ? formatDateTime(log.createdAt) : '—'}
                      </span>
                      <div style={{ minWidth: 0 }}>
                        <div className="audit-row__action">{log.action}</div>
                        <div className="tiny muted">
                          {humanize(log.actor)} · {log.subjectType ?? 'session'} · {log.ip ?? 'internal'}
                        </div>
                      </div>
                      <span className="audit-row__hash" title={log.hash}>
                        {log.hash.slice(0, 16)}…
                      </span>
                    </div>
                  ))}
                  <div className="hash-box" style={{ marginTop: 16 }}>
                    <CheckCircle2 size={15} />
                    <span className="tiny">
                      Verification recomputes each link as SHA-256(prev_hash + payload). The API checks the
                      whole chain on every read.
                    </span>
                  </div>
                </div>
              )}
            </section>
          ) : null}
        </div>
      </div>

      <SetupTwoFactorModal
        open={otpOpen}
        data={setup.data}
        pending={setup.isPending}
        onClose={() => {
          setOtpOpen(false)
          setup.reset()
        }}
        onEnabled={(next) => {
          setAuthUser(next)
          setOtpOpen(false)
          setup.reset()
          void client.invalidateQueries({ queryKey: queryKeys.settings })
          toast.success('Two-factor enabled', 'You will be asked for a code at every sign-in.')
        }}
        onError={(message) => toast.error('2FA setup failed', message)}
      />

      <DisableTwoFactorModal
        open={disableOpen}
        onClose={() => setDisableOpen(false)}
        onDisabled={(next) => {
          setAuthUser(next)
          setDisableOpen(false)
          void client.invalidateQueries({ queryKey: queryKeys.settings })
          toast.info('Two-factor disabled', 'Password sign-in no longer requires a code.')
        }}
        onError={(message) => toast.error('Could not disable 2FA', message)}
      />
    </div>
  )
}

function useNotificationsState(profile: User | undefined, onSynced: () => void) {
  const [values, setValues] = useState<Record<string, boolean>>(profile?.settings.notifications ?? {})
  const [saving, setSaving] = useState(false)
  const toast = useToast()

  useEffect(() => {
    if (profile) setValues(profile.settings.notifications ?? {})
  }, [profile])

  const toggle = async (key: string, value: boolean) => {
    const previous = values
    setValues((current) => ({ ...current, [key]: value }))
    setSaving(true)

    try {
      const response = await updatePreferences({ notifications: { [key]: value } })
      setAuthUser(response.profile)
      onSynced()
    } catch (error) {
      setValues(previous)
      toast.error(
        'Preference not saved',
        error instanceof Error ? error.message : 'Try again.',
      )
    } finally {
      setSaving(false)
    }
  }

  return { values, saving, toggle }
}

function ProfilePanel({
  profile,
  onSaved,
  onError,
}: {
  profile: User
  onSaved: (profile: User) => void
  onError: (message: string) => void
}) {
  const form = useForm({
    defaultValues: {
      name: profile.name,
      phone: profile.phone ?? '',
      address: profile.address ?? '',
      city: profile.city ?? '',
      state: profile.state ?? '',
    },
    onSubmit: async ({ value }) => {
      try {
        const response = await updateProfile({
          name: value.name,
          phone: value.phone,
          address: value.address || null,
          city: value.city || null,
          state: value.state || null,
        })
        onSaved(response.profile)
      } catch (error) {
        onError(error instanceof ApiError ? error.message : 'Please try again.')
      }
    },
  })

  return (
    <section className="surface surface--pad stack">
      <div>
        <h2 className="display-md">Profile</h2>
        <p className="hint">These details appear on receipts and verification documents.</p>
      </div>

      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault()
          void form.handleSubmit()
        }}
      >
        <div className="form-grid">
          <form.Field
            name="name"
            validators={{ onSubmit: ({ value }) => (value.trim().length >= 2 ? undefined : 'Enter your full name.') }}
          >
            {(field) => {
              const error = field.state.meta.errors[0]
              return (
                <Field label="Full name" htmlFor="profile-name" error={typeof error === 'string' ? error : undefined}>
                  <TextInput
                    id="profile-name"
                    value={field.state.value}
                    onChange={(event) => field.handleChange(event.target.value)}
                    onBlur={field.handleBlur}
                  />
                </Field>
              )
            }}
          </form.Field>

          <form.Field name="phone">
            {(field) => (
              <Field label="Phone" htmlFor="profile-phone" hint="Include country code, e.g. +234">
                <TextInput
                  id="profile-phone"
                  value={field.state.value}
                  onChange={(event) => field.handleChange(event.target.value)}
                  onBlur={field.handleBlur}
                />
              </Field>
            )}
          </form.Field>

          <form.Field name="address">
            {(field) => (
              <Field label="Street address" htmlFor="profile-address" className="form-field--full">
                <TextInput
                  id="profile-address"
                  value={field.state.value}
                  onChange={(event) => field.handleChange(event.target.value)}
                  onBlur={field.handleBlur}
                />
              </Field>
            )}
          </form.Field>

          <form.Field name="city">
            {(field) => (
              <Field label="City" htmlFor="profile-city">
                <TextInput
                  id="profile-city"
                  value={field.state.value}
                  onChange={(event) => field.handleChange(event.target.value)}
                  onBlur={field.handleBlur}
                />
              </Field>
            )}
          </form.Field>

          <form.Field name="state">
            {(field) => (
              <Field label="State" htmlFor="profile-state">
                <TextInput
                  id="profile-state"
                  value={field.state.value}
                  onChange={(event) => field.handleChange(event.target.value)}
                  onBlur={field.handleBlur}
                />
              </Field>
            )}
          </form.Field>
        </div>

        <div className="row-between">
          <span className="tiny muted">
            Email is fixed to {profile.email} and cannot be edited here.
          </span>
          <Button type="submit" loading={form.state.isSubmitting} iconLeft={<CheckCircle2 size={15} />}>
            Save profile
          </Button>
        </div>
      </form>
    </section>
  )
}

function SetupTwoFactorModal({
  open,
  data,
  pending,
  onClose,
  onEnabled,
  onError,
}: {
  open: boolean
  data?: { secret: string; otpauthUri: string; expiresInSeconds: number }
  pending: boolean
  onClose: () => void
  onEnabled: (profile: User) => void
  onError: (message: string) => void
}) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)

  const enable = async () => {
    setBusy(true)
    try {
      const response = await enableTwoFactor(code)
      setCode('')
      onEnabled(response.profile)
    } catch (error) {
      onError(error instanceof ApiError ? error.message : 'That code did not match.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Set up two-factor authentication"
      description="Scan or enter this secret in your authenticator app, then confirm a 6-digit code."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            loading={busy}
            disabled={code.length !== 6}
            onClick={() => void enable()}
            iconLeft={<ShieldCheck size={15} />}
          >
            Enable 2FA
          </Button>
        </>
      }
    >
      {pending || !data ? (
        <div className="skeleton-stack">
          <span className="skeleton" style={{ height: 60, width: '100%' }} />
          <span className="skeleton skeleton--text" style={{ width: '70%' }} />
        </div>
      ) : (
        <div className="stack">
          <div className="totp-secret">
            <span className="tiny muted" style={{ letterSpacing: '0.08em' }}>
              SECRET
            </span>
            <span>{data.secret}</span>
          </div>
          <CopyField value={data.otpauthUri} label="Copy otpauth URI" />
          <Field label="Authenticator code" htmlFor="setup-code" hint="Local demo accepts 000000">
            <TextInput
              id="setup-code"
              className="otp-input"
              inputMode="numeric"
              maxLength={6}
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
              placeholder="••••••"
            />
          </Field>
          <div className="note-box">
            <ShieldCheck size={15} />
            <span>Store this secret safely. Kora support will never ask for your code.</span>
          </div>
        </div>
      )}
    </Modal>
  )
}

function DisableTwoFactorModal({
  open,
  onClose,
  onDisabled,
  onError,
}: {
  open: boolean
  onClose: () => void
  onDisabled: (profile: User) => void
  onError: (message: string) => void
}) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)

  const disable = async () => {
    setBusy(true)
    try {
      const response = await disableTwoFactor(code)
      setCode('')
      onDisabled(response.profile)
    } catch (error) {
      onError(error instanceof ApiError ? error.message : 'That code did not match.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Disable two-factor"
      description="This weakens your account security. Confirm with a current authenticator code."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Keep 2FA
          </Button>
          <Button variant="danger" loading={busy} disabled={code.length !== 6} onClick={() => void disable()}>
            Disable 2FA
          </Button>
        </>
      }
    >
      <Field label="Authenticator code" htmlFor="disable-code">
        <TextInput
          id="disable-code"
          className="otp-input"
          inputMode="numeric"
          maxLength={6}
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
          placeholder="••••••"
        />
      </Field>
    </Modal>
  )
}
