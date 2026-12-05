# Agora Office

A modern browser office suite and the productivity half of the Agora ecosystem.
Three real editors, one design system, and a headless OpenOffice/LibreOffice
engine for document fidelity.

```powershell
# UI
cd "C:\Users\Mike Edeimu\OneDrive\Belgeler\agora suite\agora-office"
npm install
npm run dev

# Engine (optional; native XLSX/PPTX work without it)
cd ..\office-engine
pip install -r requirements.txt
.\start-engine.bat
```

Open **http://localhost:5173**. Engine status appears in the dashboard header.

---

## Architecture

```
React editors (live editing, autosave, design system)
        │ HTTP :8100
        ▼
office-engine (FastAPI)
        ├── soffice --headless (AOO/LibreOffice): DOCX/ODT/PDF/ODF conversion
        └── native openpyxl/python-pptx: XLSX + PPTX import/export
```

Apache OpenOffice is a C++/UNO/VCL desktop suite with no web build; it cannot be
ported into this UI. It is used where it is strongest: conversion and PDF/ODF.
See `../docs/openoffice-assessment.md` for the source inspection.

Important format fact: **Apache OpenOffice imports DOCX/XLSX/PPTX but only
exports PDF, ODF and legacy `.doc/.xls/.ppt`.** LibreOffice (the fork) can also
export DOCX/XLSX/PPTX. The UI reads `/health` and hides conversions the engine
cannot perform.

---

## What works

### Dashboard
- Create document / spreadsheet / presentation
- Recent, Starred, All filters; live search; rename, duplicate, star, delete
- Import DOCX/ODT/DOC/XLSX/ODS/PPTX/CSV/HTML/JSON (capability-aware)
- Autosave to `localStorage`; persistence across reloads
- Engine status chip + setup modal (binary, capabilities, limits)
- Agora attendance shortcut: CSC 301 sheet with 12 students, live percentages,
  75% at-risk highlighting

### Documents (vs Word)
- Page setup: A4/Letter, portrait/landscape, three margin presets
- Header, footer, page numbers, manual page breaks and page count
- Body/H1–H3/Quote, five font families, seven sizes
- Bold, italic, underline, strikethrough, text/highlight colour, super/subscript
- Lists, indent/outdent, four alignments, five line-spacing presets
- Tables (configurable), add/delete rows and columns, merge cells
- Images (2.5 MB inline), links, horizontal rules
- Undo/redo, find & replace with count + match case, word/char/page count
- Document outline (H1–H3) with jump-to-heading
- Five templates (notes, assignment, report, minutes, blank)
- Import DOCX/ODT/DOC/RTF via the engine; export **PDF/DOCX/ODT via the engine**
- Fallback exports: Word-compatible `.doc`, HTML, Print/PDF
- Shortcuts: Ctrl/Cmd+S, F, K, Ctrl+Enter page break

Still missing: track changes, comments, footnotes, equations, columns,
citations, mail merge, true Word pagination/repeating headers.

### Sheets (vs Excel)
- Multi-sheet workbook: add, switch, rename, delete
- Formula engine: arithmetic, comparisons, `&`, refs, ranges
  - `SUM AVERAGE COUNT COUNTA MIN MAX MEDIAN`
  - `IF IFERROR AND OR NOT ROUND INT MOD POWER SQRT`
  - `COUNTIF SUMIF CONCAT LEN UPPER LOWER TRIM`
  - cycle detection (`#CYCLE!`), `#DIV/0!`, `#VALUE!`, `#NAME?`
- Range selection, bold/italic, alignment, fill/text colour
- General/number/currency (₦)/percent formats
- Copy/cut/paste with relative-reference formula shifting; TSV paste
- 80-step undo/redo
- Insert/delete rows/columns with formula/merge remapping; column width
- Merge/unmerge; conditional formatting (>, <, ≥, ≤, =, contains)
- Row filtering with visible filter bar
- Sort by active column
- Bar/line charts from a selection
- CSV import/export
- **XLSX import/export with formulas, styles and merges (native engine)**
- ODS import as values / ODS export via the OpenOffice engine
- Agora attendance CSV import → percentages + `AT RISK`

Still missing: pivot tables, data validation, freeze panes, multi-level filters,
array formulas, macros, full chart authoring.

### Slides (vs PowerPoint)
- 16:9 canvas, four layouts, five themes, per-slide colours
- Text alignment and title/body sizes
- Text boxes, rectangles, ellipses, lines, images
  - drag to move, handle to resize, bring to front, delete
- Add/duplicate/delete/reorder slides; sorter view
- Speaker notes panel + presenter overlay (`N`)
- Fade / slide / zoom transitions; full-screen presentation
- Print/PDF every slide; JSON import/export
- **PPTX import/export with text, shapes, images and notes (native engine)**

Still missing: PPTX animations/morph, advanced shapes, image crop, slide masters,
charts/tables on slides, collaborative presenting.

---

## Verification

```powershell
cd agora-office
node playtest.cjs            # 18 core checks
node playtest-advanced.cjs   # 34 advanced editor checks
node playtest-engine.cjs     # 10 engine integration checks
```

All three suites pass with no browser errors. Engine service tests:

```powershell
cd office-engine
python -m pytest -q          # 5 tests (no office binary required)
```

The engine endpoint tests build and re-read real XLSX/PPTX files. The DOCX/PDF
conversion path is wired and capability-gated; it needs an installed AOO/LO
binary, which is **not installed in this environment** — the engine correctly
reports that instead of failing silently.

## Project layout

```
agora-office/
├─ src/
│  ├─ App.tsx                  file state, autosave, import routing
│  ├─ index.css                design system
│  ├─ types.ts                 OfficeFile / DocData / SheetData / SlidesData
│  ├─ lib/
│  │  ├─ engine.ts             engine client + capabilities
│  │  ├─ formula.ts            tokenizer, parser, evaluator, CSV, ref shifting
│  │  └─ storage.ts            localStorage, attendance sample, downloads
│  └─ components/              Dashboard, DocEditor, SheetEditor, SlidesEditor
├─ playtest*.cjs               browser checks
└─ dist/                       production build

office-engine/
├─ app.py                      FastAPI conversion + native XLSX/PPTX
├─ Dockerfile                  LibreOffice image (profile: office)
├─ requirements.txt
├─ tests/test_app.py
└─ README.md

docs/openoffice-assessment.md  source inspection, reuse and licensing
docs/agora-office-ms-office-roadmap.md  source-grounded product and engineering roadmap
```

## Agora integration

The UI is branded for the Agora portal (lecturer identity, CSC 301/CSC 305,
attendance workspace). This standalone build stores files in the browser. To
connect the backend, use the `OfficeRepository` seam in `src/lib/repository.ts`
and keep the `OfficeFile` shape. Attendance CSVs already follow the Agora export
columns.

See `../docs/agora-office-ms-office-roadmap.md` for the full source audit,
global-first architecture, and phased plan.

## Honest position on “Office parity”

OpenOffice's engines are decades of engineering; a browser UI plus a conversion
engine is the realistic architecture. The suite is a genuinely functional modern
editor with a broad working subset, not a byte-for-byte clone. Controls are only
shown when they work. AOO's import-only OOXML limitation is surfaced in the UI
rather than hidden.
