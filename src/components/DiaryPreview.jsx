import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Download, Maximize2, Minus, Plus, X } from 'lucide-react'
import { dateInfo } from '../lib/diary'
import { prepareDiary } from '../lib/drawDiary'

async function exportPdf(pages, name) {
  const { jsPDF } = await import('jspdf')
  let doc
  pages.forEach((canvas, i) => {
    const { width, height } = canvas
    const orientation = width > height ? 'landscape' : 'portrait'
    const format = [width, height]
    if (i === 0) doc = new jsPDF({ orientation, unit: 'px', format, hotfixes: ['px_scaling'] })
    else doc.addPage(format, orientation)
    doc.addImage(canvas, 'PNG', 0, 0, width, height)
  })
  doc.save(name + '.pdf')
}

export default function DiaryPreview({ data }) {
  const sheet = useRef(null)
  const dialog = useRef(null)
  const [rendered, setRendered] = useState(null)
  const [index, setIndex] = useState(0)
  const [zoom, setZoom] = useState(100)
  const [expanded, setExpanded] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const pages = rendered?.pages ?? []
  const ready = rendered?.data === data
  const current = Math.min(index, Math.max(0, pages.length - 1))
  const page = pages[current]
  useEffect(() => {
    let active = true
    const timer = setTimeout(async () => {
      try {
        const draws = await prepareDiary(data)
        if (!active) return
        const pages = draws.map((draw, i) => {
          const canvas = document.createElement('canvas')
          canvas.setAttribute('aria-label', 'Diary page ' + (i + 1))
          draw(canvas)
          return canvas
        })
        setIndex((i) => Math.min(i, pages.length - 1))
        setError('')
        setRendered({ data, pages })
      } catch {
        if (!active) return
        setError('Preview unavailable. Try another template or reload the page.')
        setRendered(null)
      }
    }, 60)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [data])

  useEffect(() => {
    if (expanded) dialog.current.showModal()
    sheet.current.replaceChildren(...(page ? [page] : []))
  }, [page, expanded])

  const fileName = 'Diary_Class_' + data.cls + '_' + dateInfo(data.date).dateStr.replaceAll('/', '-')
  async function download(pdf) {
    setBusy(true)
    setError('')
    try {
      if (pdf) await exportPdf(pages, fileName)
      else {
        const anchor = document.createElement('a')
        anchor.download = fileName + (pages.length > 1 ? '-' + (current + 1) : '') + '.png'
        anchor.href = page.toDataURL('image/png')
        anchor.click()
      }
    } catch {
      setError('Download failed. Please try again.')
    } finally {
      setBusy(false)
    }
  }
  const view = (
    <>
      <div className="between">
        <h2>Preview</h2>
        <div className="actions">
          <button className="button" disabled={!ready || busy} onClick={() => download(false)}>
            <Download />
            PNG{pages.length > 1 && ' ' + (current + 1)}
          </button>
          <button className="button primary" disabled={!ready || busy} onClick={() => download(true)}>
            <Download />
            {busy ? 'Saving…' : 'Download PDF'}
          </button>
          {expanded && (
            <button className="icon-button" onClick={() => dialog.current.close()} aria-label="Close preview">
              <X />
            </button>
          )}
        </div>
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <div className="stage">
        <div className="sheet" ref={sheet} style={{ width: zoom + '%' }} />
      </div>
      <div className="preview-foot">
        <div className="page-nav">
          {pages.length > 1 && (
            <button
              className="icon-button"
              aria-label="Previous page"
              disabled={!current}
              onClick={() => setIndex(current - 1)}
            >
              <ChevronLeft />
            </button>
          )}
          <span>
            Page {current + 1} of {pages.length || 1}
          </span>
          {pages.length > 1 && (
            <button
              className="icon-button"
              aria-label="Next page"
              disabled={current === pages.length - 1}
              onClick={() => setIndex(current + 1)}
            >
              <ChevronRight />
            </button>
          )}
        </div>
        <div className="zoom">
          <button
            className="icon-button"
            aria-label="Zoom out"
            disabled={zoom <= 50}
            onClick={() => setZoom(zoom - 10)}
          >
            <Minus />
          </button>
          <button className="percentage" title="Fit to width" onClick={() => setZoom(100)}>
            {zoom}%
          </button>
          <button
            className="icon-button"
            aria-label="Zoom in"
            disabled={zoom >= 200}
            onClick={() => setZoom(zoom + 10)}
          >
            <Plus />
          </button>
        </div>
        {!expanded && (
          <button
            className="icon-button expand"
            title="Expand preview"
            aria-label="Expand preview"
            onClick={() => setExpanded(true)}
          >
            <Maximize2 />
          </button>
        )}
      </div>
    </>
  )
  return (
    <section className="card stack preview" aria-label="Diary preview">
      {expanded ? (
        <dialog
          ref={dialog}
          className="large-preview"
          aria-label="Expanded preview"
          onClose={() => setExpanded(false)}
        >
          {view}
        </dialog>
      ) : (
        view
      )}
    </section>
  )
}
