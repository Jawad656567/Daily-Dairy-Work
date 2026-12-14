import { useEffect, useRef, useState } from 'react'
import { Check, RotateCcw, School, Upload, X } from 'lucide-react'
import { demoSchool, schoolFields, themes } from '../lib/diary'
import crest from '../crest.svg'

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

export default function SchoolDetails({ profile, username, save, applyOnce, close }) {
  const dialog = useRef(null)
  const upload = useRef(null)
  const [draft, setDraft] = useState(profile)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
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
  async function submit(event, temporary = false) {
    event.preventDefault()
    if (!draft.school.trim() || loading || saving) return
    const value = { ...draft }
    for (const { key } of schoolFields) value[key] = value[key].trim()
    if (temporary) return applyOnce(value)
    setSaving(true)
    setError('')
    try {
      await save(value)
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }
  return (
    <dialog
      ref={dialog}
      onCancel={(e) => (saving ? e.preventDefault() : close())}
      aria-labelledby="school-title"
    >
      <form onSubmit={submit} autoComplete="off">
        <div className="modalHead">
          <h2 id="school-title" className="actions">
            <School /> School details
          </h2>
          <button type="button" className="icon" aria-label="Close" onClick={close} disabled={saving}>
            <X />
          </button>
        </div>
        <div className="modalBody stack">
          <div className="profile-info">
            <strong>{username ? 'My school · ' + username : 'Save your school'}</strong>
            <p>
              {username
                ? 'Save changes here to use these details on any device.'
                : 'Choose Save details to create an account, or Use once for this visit.'}
            </p>
          </div>
          <p>Campus and Classic use these details. Original Orbit keeps its own design.</p>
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
          <div className="fields">
            {schoolFields.map(({ key, label, full, ...input }) => (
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
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button
            type="button"
            className="link muted"
            disabled={loading || saving}
            onClick={() => {
              setDraft(demoSchool)
              setError('')
            }}
          >
            <RotateCcw />
            Restore demo
          </button>
          <div className="actions">
            {username ? (
              <button type="button" className="button" onClick={close} disabled={saving}>
                Cancel
              </button>
            ) : (
              <button
                type="button"
                onClick={(event) => {
                  if (event.currentTarget.form.reportValidity()) submit(event, true)
                }}
                disabled={loading || saving || !draft.school.trim()}
              >
                Use once
              </button>
            )}
            <button className="button primary" disabled={loading || saving || !draft.school.trim()}>
              {saving ? 'Saving…' : 'Save details'}
            </button>
          </div>
        </footer>
      </form>
    </dialog>
  )
}
