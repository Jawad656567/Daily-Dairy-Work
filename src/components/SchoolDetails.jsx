import { useEffect, useRef, useState } from 'react'
import { Check, RotateCcw, School, Upload, X } from 'lucide-react'
import { demoSchool, themes } from '../lib/diary'
import crest from '../crest.svg'

const details = [
  { key: 'school', label: 'School or college name', required: true, maxLength: 80 },
  { key: 'campus', label: 'Campus or branch', placeholder: 'Main Campus', maxLength: 100 },
  { key: 'motto', label: 'School motto', placeholder: 'Learning for life', maxLength: 120 },
  { key: 'session', label: 'Academic session', placeholder: '2026–27', maxLength: 32 },
  {
    key: 'address',
    label: 'Full address',
    placeholder: 'Street, city and postal code',
    maxLength: 180,
    full: true,
  },
  { key: 'phone', label: 'Phone number', type: 'tel', placeholder: '+92 300 1234567', maxLength: 45 },
  { key: 'email', label: 'Email', type: 'email', placeholder: 'office@example.edu', maxLength: 100 },
  { key: 'website', label: 'Website', placeholder: 'www.example.edu', maxLength: 100 },
]

async function readLogo(file) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
    throw new Error('Choose a PNG, JPG or WebP file up to 5 MB.')
  }
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const scale = Math.min(1, 360 / Math.max(img.width, img.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(img.width * scale))
    canvas.height = Math.max(1, Math.round(img.height * scale))
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/png')
  } catch {
    throw new Error('Unable to read this logo. Choose another image.')
  } finally {
    URL.revokeObjectURL(url)
  }
}

export default function SchoolDetails({ profile, save, close }) {
  const dialog = useRef(null)
  const upload = useRef(null)
  const [draft, setDraft] = useState(profile)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const update = (change) => setDraft((current) => ({ ...current, ...change }))
  useEffect(() => {
    const element = dialog.current
    element.showModal()
    return () => element.close()
  }, [])
  async function chooseLogo(event) {
    const file = event.target.files[0]
    if (!file) return
    event.target.value = ''
    setLoading(true)
    setError('')
    try {
      update({ logo: await readLogo(file) })
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }
  function submit(event) {
    event.preventDefault()
    if (!draft.school.trim() || loading) return
    const value = { ...draft }
    for (const { key } of details) value[key] = value[key].trim()
    save(value)
  }
  return (
    <dialog ref={dialog} onCancel={close} aria-labelledby="school-title">
      <form onSubmit={submit}>
        <div className="modalHead">
          <h2 id="school-title" className="actions">
            <School /> School details
          </h2>
          <button type="button" className="icon" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        <div className="modalBody stack">
          <p>
            Campus and Classic use this school’s details. Leave optional fields blank to hide them on the
            diary. Original Orbit keeps its own design.
          </p>
          <div className="logo-field">
            <div className="logo-preview">
              {draft.logo === 'none' ? <School /> : <img src={draft.logo || crest} alt="School logo" />}
            </div>
            <div>
              <div className="actions">
                <input
                  type="file"
                  hidden
                  ref={upload}
                  aria-label="School logo"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={chooseLogo}
                />
                <button
                  type="button"
                  className="button small"
                  disabled={loading}
                  onClick={() => upload.current.click()}
                >
                  <Upload />
                  {loading ? 'Loading…' : 'Upload logo'}
                </button>
                {draft.logo !== 'none' && (
                  <button
                    type="button"
                    className="link muted"
                    disabled={loading}
                    onClick={() => update({ logo: 'none' })}
                  >
                    Remove
                  </button>
                )}
              </div>
              <small>PNG, JPG or WebP up to 5 MB</small>
            </div>
          </div>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}

          <div className="fields">
            {details.map(({ key, label, full, ...input }) => (
              <label key={key} className={full ? 'field full' : 'field'}>
                <span>
                  {label}
                  {input.required && <em> *</em>}
                </span>
                <input
                  {...input}
                  aria-label={label}
                  dir="auto"
                  name={key}
                  value={draft[key]}
                  onChange={(event) => update({ [key]: event.target.value })}
                />
              </label>
            ))}
            <fieldset>
              <legend>Diary colour</legend>
              <div className="swatches">
                {Object.entries(themes).map(([id, [name, color]]) => (
                  <button
                    type="button"
                    key={id}
                    title={name}
                    aria-label={name}
                    aria-pressed={id === draft.theme}
                    style={{ '--swatch': color }}
                    onClick={() => update({ theme: id })}
                  >
                    {id === draft.theme && <Check />}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>
          <label className="check">
            <input
              type="checkbox"
              role="switch"
              checked={draft.signatures}
              onChange={(e) => update({ signatures: e.target.checked })}
            />
            Teacher and parent signatures
          </label>
        </div>
        <footer className="between">
          <button
            type="button"
            className="link muted"
            disabled={loading}
            onClick={() => {
              setDraft(demoSchool)
              setError('')
            }}
          >
            <RotateCcw />
            Restore demo
          </button>
          <div className="actions">
            <button type="button" className="button" onClick={close}>
              Cancel
            </button>
            <button className="button primary" disabled={loading || !draft.school.trim()}>
              Save details
            </button>
          </div>
        </footer>
      </form>
    </dialog>
  )
}
