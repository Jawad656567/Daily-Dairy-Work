import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Plus, Trash2, WandSparkles } from 'lucide-react'
import { CLASSES, CLASS_SUBJECTS } from '../config/subjects'
import { arrangeRows, classRows, dateInfo, defaults, sample, templates, today } from '../lib/diary'
import { blankRow, formatRows, hasWork, parseHomework } from '../lib/parseHomework'
import { generateAssignments } from '../lib/generate'
import DiaryPreview from './DiaryPreview'

function RowEditor({ rows, updateRows, withCW, source, done }) {
  const list = useRef(null)
  function add() {
    updateRows([...rows, blankRow()])
    requestAnimationFrame(() => list.current?.lastElementChild?.querySelector('input')?.focus())
  }
  function change(index, patch) {
    updateRows(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)))
  }
  return (
    <>
      <div className="between">
        <div className="actions">
          <h2 id="editor-title">Edit diary</h2>
          <small role="status">
            {rows.length} {rows.length === 1 ? 'subject' : 'subjects'}
            {source === 'api' && ' · OpenAI'}
            {source === 'local' && ' · Local'}
            {source === 'fallback' && ' · Local fallback'}
          </small>
        </div>
        <button onClick={add}>
          <Plus />
          Add row
        </button>
      </div>
      <div className="stack" ref={list}>
        {rows.map((row, i) => (
          <div className="diaryRow" key={i}>
            <input
              dir="auto"
              placeholder="Subject"
              aria-label="Subject"
              value={row.name}
              onChange={(e) => change(i, { name: e.target.value })}
            />
            <div className="stack">
              {withCW && (
                <textarea
                  dir="auto"
                  rows={2}
                  placeholder="Classwork"
                  aria-label="Classwork"
                  value={row.cw}
                  onChange={(e) => change(i, { cw: e.target.value })}
                />
              )}
              <textarea
                dir="auto"
                rows={2}
                placeholder="Homework"
                aria-label="Homework"
                value={row.text}
                onChange={(e) => change(i, { text: e.target.value })}
              />
            </div>
            <button
              className="icon"
              title="Remove row"
              aria-label={'Remove row ' + (i + 1)}
              onClick={() => updateRows(rows.filter((_, j) => j !== i))}
            >
              <Trash2 />
            </button>
          </div>
        ))}
      </div>
      <div className="actions">
        <button onClick={done}>
          <Check />
          Done editing
        </button>
      </div>
    </>
  )
}

export default function Diary({ profile }) {
  const [cls, setCls] = useState('3rd')
  const [section, setSection] = useState('')
  const [date, setDate] = useState(today)
  const [options, setOptions] = useState(defaults)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(null)
  const [demoAssignments, setDemoAssignments] = useState(null)
  const [source, setSource] = useState('')
  const pending = useRef(null)
  useEffect(() => () => pending.current?.abort(), [])
  const editor = useRef(null)
  const { dayName } = dateInfo(date)
  const { template, urduFont, fontSize } = options
  const orbit = template === 'orbit'
  const withCW = orbit || options.showClasswork
  // A sample is just a starting view. Only actual user input follows the user into Orbit.
  const isDemo = !draft && !orbit
  const text = draft?.text ?? (isDemo ? sample : '')
  const rows = useMemo(
    () =>
      draft?.rows ??
      (isDemo
        ? demoAssignments
          ? arrangeRows(cls, demoAssignments)
          : parseHomework(sample)
        : classRows(cls, text)),
    [draft, isDemo, demoAssignments, cls, text],
  )
  const data = useMemo(
    () => ({
      cls,
      date,
      section,
      rows,
      style: { ...profile, ...options, showClasswork: withCW },
    }),
    [cls, date, section, rows, profile, options, withCW],
  )
  const configure = (patch) => setOptions((current) => ({ ...current, ...patch }))
  function cancelGeneration() {
    pending.current?.abort()
    pending.current = null
    setSource('')
  }
  async function generate() {
    if (pending.current) return
    const controller = new AbortController()
    pending.current = controller
    setSource('loading')
    const result = await generateAssignments(cls, text, controller.signal)
    if (controller.signal.aborted) return
    pending.current = null
    if (isDemo) setDemoAssignments(result.rows ?? parseHomework(sample))
    else if (result.rows) setDraft({ text, rows: arrangeRows(cls, result.rows) })
    if (result.rows?.some((row) => row.cw)) configure({ showClasswork: true })
    edit(result.source)
  }
  function updateText(value) {
    cancelGeneration()
    const next = classRows(cls, value)
    setDraft({ text: value, rows: next })
    if (!options.showClasswork && next.some((row) => row.cw)) configure({ showClasswork: true })
  }
  function changeClass(value) {
    if (value === cls) return
    cancelGeneration()
    setCls(value)
    if (draft) {
      const filled = draft.rows.filter(hasWork)
      setDraft({ text: formatRows(filled), rows: arrangeRows(value, filled) })
    }
  }
  function updateRows(value) {
    setDraft({ text: formatRows(value), rows: value })
  }
  function edit(generatedBy = '') {
    pending.current?.abort()
    pending.current = null
    setSource(generatedBy)
    setEditing(true)
    requestAnimationFrame(() => editor.current?.scrollIntoView({ block: 'start' }))
  }
  return (
    <div className="stack diary">
      <section className="card stack" aria-label="Diary settings">
        <div className="fields three">
          <div className="class-fields">
            <label className="field">
              <span>Class</span>
              <select aria-label="Class" value={cls} onChange={(e) => changeClass(e.target.value)}>
                {CLASSES.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Section</span>
              <input
                dir="auto"
                value={section}
                placeholder="e.g. A"
                maxLength={22}
                onChange={(e) => setSection(e.target.value)}
              />
            </label>
          </div>
          <label className="field">
            <span>{dayName}</span>
            <input
              type="date"
              aria-label="Date"
              value={date}
              max="9999-12-31"
              onChange={(e) => {
                if (e.target.validity.valid && e.target.value) setDate(e.target.value)
              }}
            />
          </label>
          <label className="field">
            <span>Template</span>
            <select
              aria-label="Template"
              value={template}
              onChange={(e) => {
                cancelGeneration()
                configure({ template: e.target.value })
              }}
            >
              {Object.entries(templates).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Urdu font</span>
            <select
              aria-label="Urdu font"
              value={urduFont}
              onChange={(e) => configure({ urduFont: e.target.value })}
            >
              <option value="nastaliq">Nastaliq</option>
              <option value="naskh">Naskh</option>
            </select>
          </label>
          <label className="field">
            <span>Text size · {fontSize}px</span>
            <input
              type="range"
              aria-label="Text size"
              min="11"
              max="22"
              value={fontSize}
              onChange={(e) => configure({ fontSize: Number(e.target.value) })}
            />
          </label>
          <label className="check" title={orbit ? 'Original Orbit always includes classwork' : undefined}>
            <input
              type="checkbox"
              role="switch"
              disabled={orbit}
              checked={withCW}
              onChange={(e) => configure({ showClasswork: e.target.checked })}
            />
            Classwork column
          </label>
        </div>
        <label className="field">
          <span>Homework</span>
          <textarea
            rows={6}
            dir="auto"
            aria-label={editing ? 'Homework notes' : 'Homework'}
            value={text}
            onChange={(e) => updateText(e.target.value)}
            placeholder={'Maths: Exercise 3.1, questions 1–4\nEnglish: Read chapter 2.\nاردو: سبق پڑھیں۔'}
          />
          <small>
            Class subjects: {CLASS_SUBJECTS[cls].map((s) => s.name).join(', ')}. Additional subjects are
            included automatically.
          </small>
        </label>
        <div className="between">
          <div className="actions">
            <button
              className="primary"
              onClick={generate}
              disabled={source === 'loading'}
              aria-busy={source === 'loading'}
            >
              <WandSparkles />
              {source === 'loading' ? 'Organizing homework…' : 'Generate diary'}
            </button>
            {!editing && (
              <button className="quiet" onClick={() => edit()}>
                Edit diary
              </button>
            )}
          </div>
          {text ? (
            <button
              className="link"
              onClick={() => {
                updateText('')
                setEditing(false)
              }}
            >
              Clear
            </button>
          ) : (
            !orbit && (
              <button
                className="link"
                onClick={() => {
                  cancelGeneration()
                  setDraft(null)
                  setDemoAssignments(null)
                }}
              >
                Load demo
              </button>
            )
          )}
        </div>
        {!withCW && rows.some((row) => row.cw) && <p>Classwork is hidden from the preview and downloads.</p>}
      </section>
      {editing && (
        <section ref={editor} aria-labelledby="editor-title" className="card stack row-editor">
          <RowEditor
            rows={rows}
            updateRows={updateRows}
            withCW={withCW}
            source={source}
            done={() => setEditing(false)}
          />
        </section>
      )}
      <DiaryPreview data={data} />
    </div>
  )
}
