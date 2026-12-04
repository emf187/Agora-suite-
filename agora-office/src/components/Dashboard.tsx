import React, { useMemo, useRef, useState } from 'react'
import { Icon } from './icons'
import { formatWhen } from '../lib/storage'
import type { EngineHealth } from '../lib/engine'
import type { FileKind, OfficeFile } from '../types'

interface Props {
  files: OfficeFile[]
  viewerName: string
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

function initials(name: string) {
  const parts = name.replace(/^(Dr|Prof|Engr|Mr|Mrs|Ms)\.?\s+/i, '').trim().split(/\s+/)
  const letters = `${parts[0]?.[0] ?? ''}${parts[parts.length - 1]?.[0] ?? ''}`
  return letters.toUpperCase() || 'AG'
}

export function Dashboard({
  files, viewerName, onCreate, onCreateAttendance, onOpen,
  onStar, onDelete, onDuplicate, onRename, onImportFile, toast,
}: Props) {
  const [tab, setTab] = useState<'recent' | 'starred' | 'all'>('recent')
  const [query, setQuery] = useState('')
  const [menuFor, setMenuFor] = useState<string | null>(null)
  const [renaming, setRenaming] = useState<OfficeFile | null>(null)
  const [deleting, setDeleting] = useState<OfficeFile | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const importRef = useRef<HTMLInputElement>(null)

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
        <button className="avatar" title="Agora profile" onClick={() => toast(`Signed in as ${viewerName} · Agora portal`)}>
          {initials(viewerName)}
        </button>
      </header>

      <main className="dash">
        <div className="dash-head">
          <div>
            <p className="eyebrow">Agora workspace</p>
            <h1 className="dash-title">{greeting()}, {viewerName}.</h1>
            <p className="dash-sub">
              Your documents, spreadsheets and presentations, connected to your courses in the Agora portal.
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

        <p className="dash-foot">
          Autosaved locally. In the full Agora deployment, files sync to your course workspace and are visible to registered students only.
        </p>
      </main>

      {menuFor && <div style={{ position: 'fixed', inset: 0, zIndex: 50 }} onClick={() => setMenuFor(null)} />}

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
