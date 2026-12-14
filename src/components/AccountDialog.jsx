import { useEffect, useRef, useState } from 'react'
import { Eye, EyeOff, UserRound, X } from 'lucide-react'
import { accountRequest } from '../lib/account'

export default function AccountDialog({ profile, signedIn, close }) {
  const dialog = useRef(null)
  const [creating, setCreating] = useState(Boolean(profile))
  const [visible, setVisible] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    const element = dialog.current
    element.showModal()
    return () => element.close()
  }, [])

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    const fields = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      const account = await accountRequest(creating ? '/register' : '/login', {
        username: fields.get('username'),
        password: fields.get('password'),
        remember: fields.has('remember'),
        profile: creating ? profile : undefined,
      })
      signedIn(account, creating)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <dialog
      ref={dialog}
      className="account-dialog"
      aria-labelledby="account-title"
      onCancel={(e) => (busy ? e.preventDefault() : close())}
    >
      <form onSubmit={submit}>
        <div className="modalHead">
          <h2 id="account-title" className="actions">
            <UserRound /> {creating ? 'Create account' : 'Sign in'}
          </h2>
          <button type="button" className="icon" aria-label="Close account" disabled={busy} onClick={close}>
            <X />
          </button>
        </div>
        <div className="modalBody stack">
          <p>
            {creating ? (
              profile ? (
                <>
                  Save <strong>{profile.school}</strong> to your account and use it on any device.
                </>
              ) : (
                'Save your school details and logo once, then use them on any device.'
              )
            ) : (
              'Sign in to load your saved school details and logo.'
            )}
          </p>
          <div className="field">
            <label htmlFor="account-username">Username</label>
            <input
              id="account-username"
              name="username"
              autoComplete="username"
              required
              minLength={3}
              maxLength={40}
            />
            {creating && <small>3–40 characters, no spaces.</small>}
          </div>
          <div className="field">
            <label htmlFor="account-password">Password</label>
            <div className="password-input">
              <input
                id="account-password"
                name="password"
                type={visible ? 'text' : 'password'}
                autoComplete={creating ? 'new-password' : 'current-password'}
                required
                minLength={creating ? 12 : undefined}
                maxLength={128}
              />
              <button
                type="button"
                className="icon"
                aria-label={visible ? 'Hide password' : 'Show password'}
                onClick={() => setVisible(!visible)}
              >
                {visible ? <EyeOff /> : <Eye />}
              </button>
            </div>
            {creating && <small>Use at least 12 characters. Keep your password somewhere safe.</small>}
          </div>
          <label className="check">
            <input type="checkbox" name="remember" />
            <span>
              Keep me signed in for 30 days<small>Only on a personal device.</small>
            </span>
          </label>
          {error && <p role="alert">{error}</p>}
          <button className="primary" disabled={busy}>
            {busy ? 'Please wait…' : creating ? 'Create account' : 'Sign in'}
          </button>
          <div className="actions">
            <small>{creating ? 'Already have an account?' : 'New here?'}</small>
            <button
              className="link"
              type="button"
              disabled={busy}
              onClick={() => {
                setCreating(!creating)
                setVisible(false)
                setError('')
              }}
            >
              {creating ? 'Sign in' : 'Create account'}
            </button>
          </div>
        </div>
      </form>
    </dialog>
  )
}
