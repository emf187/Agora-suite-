import React, { useMemo, useRef, useState } from 'react'
import { Icon } from './icons'
import { formatWhen } from '../lib/storage'
import { engineLabel } from '../lib/engine'
import type { EngineHealth } from '../lib/engine'
import type { FileKind, OfficeFile } from '../types'

interface Props {
  files: OfficeFile[]
  engine: EngineHealth | null
  engineChecked: boolean
  onRefreshEngine: () => Promise<EngineHealth | null>
  onCreate: (kind: FileKind) => void
  onCreateAttendance: () => void
  onOpen: (id: string) => void
  onStar: (id: string) => void
  onDelete: (id: string) => void
  onDuplicate: (id: string) => void
  onRename: (id: string, name: string) => void
  onImportFile: (file: File) => void
  toast: (message: string) => void
}

const kindLabel: Record<FileKind, string> = { doc: 'Document', sheet: 'Spreadsheet', slides: 'Presentation' }
const kindIcon: Record<FileKind, 'doc' | 'sheet' | 'slides'> = { doc: 'doc', sheet: 'sheet', slides: 'slides' }

function greeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

export function Dashboard({
  files, engine, engineChecked, onRefreshEngine, onCreate, onCreateAttendance, onOpen,
  onStar, onDelete, onDuplicate, onRename, onImportFile, toast,
}: Props) {
  const [tab, setTab] = useState<'recent' | 'starred' | 'all'>('recent')
  const [query, setQuery] = useState('')
  const [menuFor, setMenuFor] = useState<string | null>(null)
  const [renaming, setRenaming] = useState<OfficeFile | null>(null)
  const [deleting, setDeleting] = useState<OfficeFile | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [engineOpen, setEngineOpen] = useState(false)
  const [engineRefreshing, setEngineRefreshing] = useState(false)
  const importRef = useRef<HTMLInputElement>(null)

  const engineState = !engineChecked
    ? 'checking'
    : !engine
      ? 'offline'
      : engine.engine.available
        ? 'ready'
        : 'warn'

  async function refreshEngineModal() {
    setEngineRefreshing(true)
    await onRefreshEngine()
    setEngineRefreshing(false)
  }

  const visible = useMemo(() => {
    let list = [...files]
    if (tab === 'starred') list = list.filter((f) => f.starred)
    if (query.trim()) {
      const q = query.trim().toLowerCase()
      list = list.filter((f) => f.name.toLowerCase().includes(q))
    }
    list.sort((a, b) => b.updatedAt - a.updatedAt)
    return list
  }, [files, tab, query])

  const recentCount = files.length
  const starredCount = files.filter((f) => f.starred).length

  function beginRename(file: OfficeFile) {
    setRenaming(file)
    setRenameValue(file.name)
    setMenuFor(null)
  }

  return (
    <div className="app">
      <header className="topbar">
        <a className="brand" href="#" onClick={(e) => e.preventDefault()}>
          <span className="brand-mark">A</span>
          <span className="brand-name">Agora <em>Office</em></span>
        </a>
        <div className="spacer" />
        <div className="searchbox">
          <span className="search-icon"><Icon name="search" size={15} /></span>
          <input
            className="field"
            placeholder="Search files…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search files"
          />
        </div>
        <button
          className={`engine-chip ${engineState}`}
          onClick={() => setEngineOpen(true)}
          title="Office engine status and setup"
        >
          <span className="engine-dot" />
          <span className="hide-sm">
            {engineState === 'checking'
              ? 'Checking engine…'
              : engineState === 'offline'
                ? 'Engine offline'
                : engineLabel(engine)}
          </span>
        </button>
        <button className="btn outline" onClick={() => importRef.current?.click()}>
          <Icon name="upload" size={15} /> <span className="hide-sm">Import</span>
        </button>
        <input
          ref={importRef}
          type="file"
          accept=".csv,.txt,.html,.json,.docx,.doc,.odt,.rtf,.xlsx,.ods,.pptx"
          style={{ display: 'none' }}
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) onImportFile(f)
            e.target.value = ''
          }}
        />
        <button className="avatar" title="Agora profile" onClick={() => toast('Signed in as Demo Lecturer · Agora portal')}>
          AL
        </button>
      </header>

      <main className="dash">
        <div className="dash-head">
          <div>
            <p className="eyebrow">Agora workspace</p>
            <h1 className="dash-title">{greeting()}, Dr. Ada.</h1>
            <p className="dash-sub">
              Your documents, spreadsheets and presentations — connected to your courses in the Agora portal.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn outline" onClick={() => importRef.current?.click()}>
              <Icon name="upload" size={15} /> Import file
            </button>
            <button className="btn primary" onClick={() => onCreate('doc')}>
              <Icon name="plus" size={15} /> New file
            </button>
          </div>
        </div>

        <section className="eco" aria-label="Agora integration">
          <span className="eco-badge"><Icon name="cap" size={18} /></span>
          <div>
            <h4>Connected to Agora Classroom</h4>
            <p>CSC 301 · CSC 305 · 40 students registered · attendance sync available</p>
          </div>
          <button className="btn outline sm" onClick={onCreateAttendance}>
            <Icon name="sheet" size={14} /> Open attendance sheet
          </button>
        </section>

        <div className="quick-grid">
          <button className="quick-card" style={{ ['--tint' as string]: 'var(--accent-soft)', ['--tone' as string]: 'var(--accent)' }} onClick={() => onCreate('doc')}>
            <span className="quick-icon"><Icon name="doc" size={20} /></span>
            <span>
              <span className="quick-title">New document</span>
              <span className="quick-desc">Write notes, assignments and lecture handouts.</span>
            </span>
          </button>
          <button className="quick-card" style={{ ['--tint' as string]: 'var(--ok-soft)', ['--tone' as string]: 'var(--ok)' }} onClick={() => onCreate('sheet')}>
            <span className="quick-icon"><Icon name="sheet" size={20} /></span>
            <span>
              <span className="quick-title">New spreadsheet</span>
              <span className="quick-desc">Gradebooks, attendance and formulas that calculate.</span>
            </span>
          </button>
          <button className="quick-card" style={{ ['--tint' as string]: 'var(--gold-soft)', ['--tone' as string]: 'var(--gold)' }} onClick={() => onCreate('slides')}>
            <span className="quick-icon"><Icon name="slides" size={20} /></span>
            <span>
              <span className="quick-title">New presentation</span>
              <span className="quick-desc">Build slides and present them full screen.</span>
            </span>
          </button>
        </div>

        <div className="dash-toolbar">
          <div className="seg" role="tablist" aria-label="Filter files">
            <button className={tab === 'recent' ? 'on' : ''} onClick={() => setTab('recent')}>Recent</button>
            <button className={tab === 'starred' ? 'on' : ''} onClick={() => setTab('starred')}>Starred</button>
            <button className={tab === 'all' ? 'on' : ''} onClick={() => setTab('all')}>All files</button>
          </div>
          <span className="count-chip">
            {visible.length} {visible.length === 1 ? 'file' : 'files'}
            {tab === 'recent' ? ` · ${recentCount} total` : ''}
            {tab === 'starred' ? ` · ${starredCount} starred` : ''}
          </span>
        </div>

        {visible.length === 0 ? (
          <div className="empty">
            <span style={{ color: 'var(--line-strong)' }}>
              <Icon name="folder" size={38} strokeWidth={1.25} />
            </span>
            <h3>{query ? 'No files match your search' : tab === 'starred' ? 'No starred files yet' : 'Your workspace is ready'}</h3>
            <p>
              {query
                ? 'Try a different name, or clear the search to see everything.'
                : 'Create a document, spreadsheet or presentation. Files are saved automatically in this browser.'}
            </p>
            {!query && (
              <button className="btn primary" onClick={() => onCreate('doc')}>
                <Icon name="plus" size={15} /> Create your first file
              </button>
            )}
          </div>
        ) : (
          <div className="files-grid">
            {visible.map((file) => (
              <article
                key={file.id}
                className="file-card"
                onClick={() => onOpen(file.id)}
                onKeyDown={(e) => { if (e.key === 'Enter') onOpen(file.id) }}
                tabIndex={0}
                role="button"
                aria-label={`Open ${file.name}`}
              >
                <div className="file-top">
                  <span className={`file-icon ${file.kind}`}><Icon name={kindIcon[file.kind]} size={19} /></span>
                  <button
                    className={`star-btn ${file.starred ? 'on' : ''}`}
                    aria-label={file.starred ? 'Unstar file' : 'Star file'}
                    onClick={(e) => { e.stopPropagation(); onStar(file.id) }}
                  >
                    <Icon name="star" size={15} />
                  </button>
                </div>
                <h3 className="file-name">{file.name}</h3>
                <div className="file-meta">
                  <span>{formatWhen(file.updatedAt)}</span>
                  <span className="kind-tag">{kindLabel[file.kind]}</span>
                </div>

                <div className="file-menu-btn" onClick={(e) => e.stopPropagation()}>
                  <div className="menu-wrap">
                    <button
                      className="btn icon sm ghost"
                      aria-label="File actions"
                      onClick={() => setMenuFor(menuFor === file.id ? null : file.id)}
                    >
                      <Icon name="more" size={15} />
                    </button>
                    {menuFor === file.id && (
                      <div className="menu" style={{ bottom: 'calc(100% + 4px)', top: 'auto' }} onClick={(e) => e.stopPropagation()}>
                        <button onClick={() => onOpen(file.id)}><Icon name="external" size={14} /> Open</button>
                        <button onClick={() => beginRename(file)}><Icon name="pencil" size={14} /> Rename</button>
                        <button onClick={() => { onDuplicate(file.id); setMenuFor(null) }}><Icon name="copy" size={14} /> Duplicate</button>
                        <button onClick={() => { onStar(file.id); setMenuFor(null) }}><Icon name="star" size={14} /> {file.starred ? 'Unstar' : 'Star'}</button>
                        <div className="sep" />
                        <button className="danger" onClick={() => { setDeleting(file); setMenuFor(null) }}><Icon name="trash" size={14} /> Delete</button>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        <p style={{ color: 'var(--muted)', fontSize: 12, marginTop: 34 }}>
          Autosaved locally. In the full Agora deployment, files sync to your course workspace and are visible to registered students only.
        </p>
      </main>

      {menuFor && <div style={{ position: 'fixed', inset: 0, zIndex: 50 }} onClick={() => setMenuFor(null)} />}

      {engineOpen && (
        <div className="modal-backdrop" onClick={() => setEngineOpen(false)}>
          <div className="modal wide engine-modal" onClick={(e) => e.stopPropagation()}>
            <h3>Office engine</h3>
            <p>
              Agora uses Apache OpenOffice or LibreOffice as a headless document engine for
              conversion and PDF/ODF fidelity. The React editors stay in control of the UI.
            </p>

            <div className="engine-status-row">
              <span className={`engine-dot ${engineState}`} />
              <strong>
                {!engineChecked
                  ? 'Checking the engine…'
                  : !engine
                    ? 'Engine service is not reachable'
                    : engine.engine.available
                      ? `${engine.engine.name} ${engine.engine.version}`
                      : 'Engine service online · no office binary found'}
              </strong>
              <button className="btn sm outline" onClick={refreshEngineModal} disabled={engineRefreshing}>
                {engineRefreshing ? 'Checking…' : 'Refresh'}
              </button>
            </div>

            {engine && (
              <>
                <div className="engine-grid">
                  <div><span>Service</span><strong>{engine.service} {engine.version}</strong></div>
                  <div><span>Binary</span><strong className="mono">{engine.engine.path ?? 'not found'}</strong></div>
                  <div><span>Upload limit</span><strong>{engine.limits.maxUploadMB} MB</strong></div>
                  <div><span>Conversion timeout</span><strong>{engine.limits.timeoutSeconds}s</strong></div>
                </div>
                {engine.engine.error && <p className="engine-warning">{engine.engine.error}</p>}
                <div className="engine-caps">
                  <div>
                    <span className="engine-cap-label">Can convert to</span>
                    {engine.capabilities.convert.length
                      ? engine.capabilities.convert.map((format) => <span className="cap-tag" key={format}>{format}</span>)
                      : <span className="muted">none until a binary is installed</span>}
                  </div>
                  <div>
                    <span className="engine-cap-label">Native import / export</span>
                    <span className="cap-tag">XLSX</span>
                    <span className="cap-tag">PPTX</span>
                    <span className="muted">works without OpenOffice</span>
                  </div>
                </div>
              </>
            )}

            <div className="engine-setup">
              <h4>Connect Apache OpenOffice or LibreOffice</h4>
              <ol>
                <li>Install Apache OpenOffice or LibreOffice on the machine that runs the engine.</li>
                <li>Start the engine: <code>office-engine\start-engine.bat</code> (port 8100).</li>
                <li>If <code>soffice</code> is not on PATH, set <code>SOFFICE_BIN</code> to its full path and restart.</li>
                <li>Or run the container: <code>docker compose --profile office up -d office-engine</code>.</li>
              </ol>
              <p>
                Apache OpenOffice can import DOCX/XLSX/PPTX but only writes PDF, ODF and legacy
                binary formats. LibreOffice is recommended when you need modern Office export.
                Native XLSX/PPTX import and export in Agora work with either, or with no binary.
              </p>
            </div>

            <div className="modal-actions">
              <button className="btn outline" onClick={refreshEngineModal} disabled={engineRefreshing}>
                {engineRefreshing ? 'Checking…' : 'Recheck'}
              </button>
              <button className="btn primary" onClick={() => setEngineOpen(false)}>Done</button>
            </div>
          </div>
        </div>
      )}

      {renaming && (
        <div className="modal-backdrop" onClick={() => setRenaming(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Rename file</h3>
            <p>Give this {kindLabel[renaming.kind].toLowerCase()} a clear name.</p>
            <input
              className="field"
              autoFocus
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && renameValue.trim()) { onRename(renaming.id, renameValue.trim()); setRenaming(null) }
                if (e.key === 'Escape') setRenaming(null)
              }}
              aria-label="File name"
            />
            <div className="modal-actions">
              <button className="btn outline" onClick={() => setRenaming(null)}>Cancel</button>
              <button
                className="btn primary"
                disabled={!renameValue.trim()}
                onClick={() => { onRename(renaming.id, renameValue.trim()); setRenaming(null) }}
              >
                Save name
              </button>
            </div>
          </div>
        </div>
      )}

      {deleting && (
        <div className="modal-backdrop" onClick={() => setDeleting(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Delete “{deleting.name}”?</h3>
            <p>This removes the file from this browser. It cannot be undone.</p>
            <div className="modal-actions">
              <button className="btn outline" onClick={() => setDeleting(null)}>Cancel</button>
              <button className="btn danger" onClick={() => { onDelete(deleting.id); setDeleting(null) }}>Delete file</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
