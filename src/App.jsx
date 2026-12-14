import { useEffect, useState } from 'react'
import { Moon, School, Sun } from 'lucide-react'
import '@fontsource-variable/dm-sans'
import '@fontsource/noto-naskh-arabic/400.css'
import '@fontsource/noto-nastaliq-urdu/400.css'
import Diary from './components/Diary'
import SchoolDetails from './components/SchoolDetails'
import { loadSchool, schoolKey } from './lib/diary'

function readMode() {
  try {
    return localStorage.getItem('mode') === 'dark'
  } catch {
    return false
  }
}

export default function App() {
  const [profile, setProfile] = useState(loadSchool)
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
  function saveProfile(value) {
    setProfile(value)
    setSettingsOpen(false)
    try {
      localStorage.setItem(schoolKey, JSON.stringify(value))
      setNotice('School details saved for Campus and Classic.')
    } catch {
      setNotice('Browser storage unavailable. Changes apply to this tab only.')
    }
  }
  return (
    <main className="standalone">
      <div className="between">
        <button className="details-button" onClick={() => setSettingsOpen(true)}>
          <School /> School details
        </button>
        <button
          className="icon"
          aria-label={dark ? 'Light mode' : 'Dark mode'}
          onClick={() => setDark(!dark)}
        >
          {dark ? <Sun /> : <Moon />}
        </button>
      </div>
      <header className="heading">
        <h1>School diary generator</h1>
        <p>Paste homework, edit each subject and download the finished diary.</p>
      </header>
      <Diary profile={profile} />
      {settingsOpen && (
        <SchoolDetails profile={profile} save={saveProfile} close={() => setSettingsOpen(false)} />
      )}
      {notice && (
        <div role="status" className="toast">
          {notice}
        </div>
      )}
    </main>
  )
}
