import { useCallback, useEffect, useRef, useState } from 'react'
import { LogOut, Moon, School, Sun, UserRound } from 'lucide-react'
import '@fontsource-variable/dm-sans'
import '@fontsource/noto-naskh-arabic/400.css'
import '@fontsource/noto-nastaliq-urdu/400.css'
import Diary from './components/Diary'
import SchoolDetails from './components/SchoolDetails'
import AccountDialog from './components/AccountDialog'
import { demoSchool } from './lib/diary'
import { accountRequest } from './lib/account'

function readMode() {
  try {
    return localStorage.getItem('mode') === 'dark'
  } catch {
    return false
  }
}

export default function App() {
  const [account, setAccount] = useState(undefined)
  const [guestProfile, setGuestProfile] = useState(demoSchool)
  const [auth, setAuth] = useState(null)
  const [loggingOut, setLoggingOut] = useState(false)
  const [diaryId, setDiaryId] = useState(0)
  const channel = useRef(null)
  const profile = account?.profile ?? guestProfile
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [dark, setDark] = useState(readMode)
  const [notice, setNotice] = useState('')
  useEffect(() => {
    document.documentElement.dataset.mode = dark ? 'dark' : 'light'
    try {
      localStorage.setItem('mode', dark ? 'dark' : 'light')
    } catch {
      /* Still switch themes in this tab. */
    }
  }, [dark])
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 3600)
    return () => clearTimeout(timer)
  }, [notice])
  const clearSession = useCallback(() => {
    setAccount(null)
    setGuestProfile(demoSchool)
    setAuth(null)
    setSettingsOpen(false)
    setDiaryId((id) => id + 1)
    setNotice('')
  }, [])

  useEffect(() => {
    let active = true
    accountRequest().then(
      (value) => active && setAccount(value),
      () => active && setAccount(null),
    )
    // Invalidate other open tabs when an account changes. No school data is broadcast.
    if ('BroadcastChannel' in window) channel.current = new BroadcastChannel('diary-account')
    if (channel.current)
      channel.current.onmessage = () => {
        active = false
        clearSession()
      }
    function restore(event) {
      if (event.persisted) window.location.reload()
    }
    window.addEventListener('pageshow', restore)
    return () => {
      active = false
      channel.current?.close()
      window.removeEventListener('pageshow', restore)
    }
  }, [clearSession])

  useEffect(() => {
    if (!account) return
    let timer
    function checkExpiry() {
      const left = account.expires - Date.now()
      if (left > 0) timer = setTimeout(checkExpiry, Math.min(left, 2147483647))
      else {
        clearSession()
        setNotice('Your session ended. Sign in again to load your school.')
      }
    }
    checkExpiry()
    return () => clearTimeout(timer)
  }, [account, clearSession])

  function signedIn(value, created) {
    channel.current?.postMessage('changed')
    setAccount(value)
    setGuestProfile(demoSchool)
    setAuth(null)
    setSettingsOpen(!value.profile)
    setNotice(created && value.profile ? 'School saved to your account.' : 'Signed in as ' + value.username)
  }
  async function signOut() {
    setLoggingOut(true)
    try {
      await accountRequest('/logout', {})
      channel.current?.postMessage('changed')
      clearSession()
      setNotice('Signed out.')
    } catch {
      setNotice('Could not sign out. Check your connection and try again.')
    } finally {
      setLoggingOut(false)
    }
  }
  async function saveProfile(value) {
    if (!account) return setAuth({ profile: value })
    try {
      const updated = await accountRequest('/school', { username: account.username, profile: value })
      // Signing out in another tab invalidates any response still on its way here.
      setAccount((current) => (current === account ? updated : current))
      setSettingsOpen(false)
      setNotice('School details saved to your account.')
    } catch (error) {
      if (error.status !== 401) throw error
      clearSession()
      setNotice(error.message)
    }
  }
  return (
    <main className="standalone">
      <div className="between">
        <div className="actions">
          <button
            className="details-button"
            disabled={account === undefined || loggingOut}
            onClick={() => setSettingsOpen(true)}
          >
            <School /> School details
          </button>
          {account?.profile && (
            <strong className="school-name" dir="auto">
              {account.profile.school}
            </strong>
          )}
        </div>
        <div className="actions account-actions">
          {account ? (
            <>
              <span className="account-name" dir="auto">
                {account.username}
              </span>
              <button className="quiet" disabled={loggingOut} onClick={signOut}>
                <LogOut /> Sign out
              </button>
            </>
          ) : (
            <button className="quiet" disabled={account === undefined} onClick={() => setAuth({})}>
              <UserRound /> Sign in
            </button>
          )}
          <button
            className="icon"
            aria-label={dark ? 'Light mode' : 'Dark mode'}
            onClick={() => setDark(!dark)}
          >
            {dark ? <Sun /> : <Moon />}
          </button>
        </div>
      </div>
      <header className="heading">
        <h1>School diary generator</h1>
        <p>Paste homework, edit each subject and download the finished diary.</p>
      </header>
      {account === undefined ? <p>Loading school details…</p> : <Diary key={diaryId} profile={profile} />}
      {settingsOpen && (
        <SchoolDetails
          profile={profile}
          username={account?.username}
          save={saveProfile}
          applyOnce={(value) => {
            setGuestProfile(value)
            setSettingsOpen(false)
            setNotice('School details applied for this visit.')
          }}
          close={() => setSettingsOpen(false)}
        />
      )}
      {auth && <AccountDialog profile={auth.profile} signedIn={signedIn} close={() => setAuth(null)} />}
      {notice && (
        <div role="status" className="toast">
          {notice}
        </div>
      )}
    </main>
  )
}
