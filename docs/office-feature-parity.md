# Agora Office — feature parity matrix

**Purpose:** compare the current editors with Microsoft Word / Excel / PowerPoint and WPS Office, then choose what to build first. This is a feature map, not a promise of full parity.

**Priority key**

- **P0 — credible:** required for a university to replace Office/WPS for everyday academic work.
- **P1 — competitive:** expected by most Office/WPS users; closes the visible gaps.
- **P2 — deep parity:** power-user, enterprise, and long-tail features.

**Current baseline**

| Editor | Already working |
|---|---|
| Documents | Rich text, headings, lists, tables, images, links, alignment, colours, highlights, super/subscript, line spacing, manual page breaks, find/replace, outline, templates, page setup, header/footer, print/PDF, DOCX/ODT import, DOCX/ODT/PDF export |
| Sheets | Tabs, grid, ~60 formulas, styles, merges, conditional formatting, filters, bar/line charts, row/column edits, CSV, XLSX/ODS, attendance template |
| Slides | 16:9 canvas, 4 layouts, 5 themes, title/body, text boxes, 6 shapes, images, speaker notes, 3 transitions, presenter overlay, PPTX/JSON, print/PDF |
| Shared | Module gateway, adapter gateway, local/API repository seam, optional conversion engine, portal embed, dark mode |

---

## 1. Shared foundation

These gaps affect all three editors. They are the difference between "a web editor" and "an Office replacement".

| Area | Missing | Priority |
|---|---|---|
| Typography | Metric-compatible font pack, self-hosted fonts, font embedding, OpenType features, fallback chains, RTL/complex-script shaping, hyphenation, line breaking, font manager | P0 |
| Layout | Real pagination engine, section/page styles, headers/footers per section, measured line breaking, widow/orphan control, keep-with-next, text frames, anchored objects | P0 |
| File formats | Round-trip fixture corpus for DOCX/XLSX/PPTX/PDF/ODF; repair-free export; embedded fonts; PDF bookmarks/tagging; import warnings | P0 |
| UI shell | Ribbon/contextual tabs, command search, mini toolbar, format painter, paste options, right-click menus, keyboard shortcut map, quick access bar | P1 |
| Review | Comments, replies, mentions, track changes, accept/reject, compare/merge documents | P0 for documents, P1 elsewhere |
| Collaboration | Sharing links, permissions, presence, co-authoring, offline sync, conflict copies | P1 |
| Versioning | Per-save versions, restore, retention, audit trail | P0 |
| Templates | Academic templates, institution branding, theme fonts/colours, style sets | P1 |
| Accessibility | WCAG 2.2 AA, alt text, accessibility checker, tagged PDF, screen-reader grid semantics, reduced motion | P1 |
| Internationalisation | Locale packs, RTL, localized dates/numbers/currency, paper sizes, grading scales, term models | P1 |
| AI assist | Summarise, rewrite, generate outline/slides, explain formulas, analyse data, with privacy controls | P2 differentiator |
| Offline/PWA | IndexedDB, asset cache, background sync, update prompt, export-all/restore | P0 |
| Mobile | Touch editing, on-screen keyboard, 390 px layouts, performance budgets | P1 |

### Font and typography pack

The editor currently uses Google-hosted fonts plus system fallbacks. For real parity, bundle and self-host a versioned font pack. The engine must install the same pack so PDF and Office exports are reproducible.

| Use | Font | Metric-compatible with | Notes |
|---|---|---|---|
| UI | Inter / Geist | — | Self-host WOFF2; small subset |
| Body sans | Liberation Sans / Arimo | Arial | OFL; verify before redistribution |
| Body serif | Liberation Serif / Tinos | Times New Roman | OFL |
| Mono | Liberation Mono / Cousine | Courier New | OFL |
| Office sans | Carlito | Calibri | OFL; essential for DOCX fidelity |
| Office serif | Caladea | Cambria | OFL; essential for DOCX fidelity |
| UI/Windows | Selawik | Segoe UI | OFL; check current license |
| Serif | Gelasio | Georgia | OFL |
| Math | STIX Two Math / Latin Modern Math / Noto Math | Cambria Math | For equations and scientific documents |
| Symbols | OpenSymbol / Noto Sans Symbols 2 / DejaVu Sans | Symbol/Wingdings | OpenSymbol is the OpenOffice symbol font |
| Broad scripts | Noto Sans / Noto Serif families | — | Arabic, Hebrew, Devanagari, Bengali, Ethiopic, etc. |
| Academic serif | Source Serif 4 / EB Garamond / Merriweather / Lora | — | Templates and long-form writing |
| Handwriting | Caveat | — | Existing decorative font |
| Presentation | Inter / Manrope / Sora | — | Slide themes and titles |

Required font work:

- Self-host, version and cache the pack; do not depend on Google Fonts at runtime.
- Store font family, embedding flag, fallback chain and font-pack version in the document model.
- Embed/subset fonts in PDF and Office exports; warn when a font cannot be embedded.
- Implement metric-compatible substitution so DOCX pagination does not jump.
- Expose a font manager with previews, groups and recent fonts.
- Support OpenType kerning, ligatures, small caps, stylistic sets, super/subscript and tabular figures.
- Add RTL/complex-script layout, bidi text, hyphenation and locale-aware line breaking.

---

## 2. Documents (Word / Writer parity)

### Current strengths
Rich text, headings, lists, basic tables, images, links, page setup, header/footer, find/replace, outline, templates, print/PDF.

### Missing features

**P0 — credible**

- Styles: paragraph, character, list and table styles; style inspector; style sets; theme fonts and colours.
- Real pagination: measured page height, widow/orphan control, keep-with-next, keep-together.
- Sections: independent headers/footers, different first page, odd/even pages, page numbering formats.
- Headers/footers that repeat correctly across pages.
- Footnotes and endnotes.
- Comments and track changes (insert/delete/format), accept/reject.
- Page breaks beyond manual breaks; column layouts.
- Images with wrap, crop, anchor, position, alt text.
- Tables: repeat header row, cell margins, borders/shading, row/column sizing, split/merge, table sort.
- Text boxes and basic shapes.
- Document protection/restrict editing.
- Field codes: page, pages, date, file name, TOC.
- Word count already exists; add selection count and readability.
- Spellcheck, autocorrect, autoformat, grammar and thesaurus.
- Find/replace with regex, whole-word, format matching.
- Export: DOCX fidelity, ODT, PDF with bookmarks, HTML, RTF.
- Undo/redo across large edits and recovery after a crash.

**P1 — competitive**

- Table of contents, captions, cross-references, bookmarks, index.
- Citations, bibliography, footnotes/endnotes styles.
- Equations (OMML/MathML) and symbols.
- Charts, SmartArt-equivalent diagrams and drawing tools.
- Watermarks, page borders, drop caps, cover pages.
- Multilevel lists and numbering styles.
- Text effects: shadows, outlines, gradients, small caps, ligatures, kerning.
- Format painter, clear formatting, navigation pane.
- Compare documents, merge revisions, document inspector.
- Mail merge, envelopes and labels.
- Forms and content controls.
- Master documents and subdocuments.
- PDF export with tagged accessibility and form fields.
- Document properties and metadata.
- Language packs and RTL/bidi editing.

**P2 — deep parity**

- Advanced field codes, cross-references and indexes.
- Bibliography/citation styles, legal numbering, endnote continuation.
- Advanced table formulas and chart data tables.
- Digital signatures and redaction.
- EPUB export and long-document book publishing.
- Macros/VBA: deliberately out of scope.

---

## 3. Sheets (Excel / Calc parity)

### Current strengths
Grid, tabs, ~60 formulas, styles, merges, conditional formatting, filters, bar/line charts, row/column operations, CSV/XLSX/ODS, attendance template.

### Missing features

**P0 — credible**

- Formula library expansion:
  - Date/time: TODAY, NOW, DATE, EDATE, EOMONTH, WORKDAY, NETWORKDAYS, DATEDIF.
  - Lookup/reference: VLOOKUP, HLOOKUP, XLOOKUP, INDEX, MATCH, OFFSET, INDIRECT, CHOOSE, ROW, COLUMN, ROWS, COLUMNS.
  - Financial: PMT, IPMT, PPMT, FV, PV, RATE, NPV, IRR, NPER.
  - Statistical: STDEV, VAR, CORREL, SLOPE, INTERCEPT, PERCENTILE, QUARTILE, RANK, LARGE, SMALL, MODE.
  - Math: SUMPRODUCT, AGGREGATE, SUBTOTAL, PRODUCT, RAND, RANDBETWEEN, GCD, LCM, LOG, LN, EXP, trig.
  - Text: TEXT, VALUE, FIND, REPLACE, PROPER, REPT, TEXTJOIN.
  - Logical: IFS, SWITCH, XOR.
  - Information: ISERROR, ISNA, ISEVEN, ISODD, TYPE, CELL.
- Cross-sheet references, named ranges, absolute/relative references, 3D references.
- Dynamic arrays/spill and array formulas.
- Data validation: list, number, date, custom, input messages, error alerts.
- Freeze panes and split view.
- Advanced sort (multi-level) and filter.
- Full number formats: custom, date/time, accounting, locale currency, fractions, scientific, text, negative in red, indent, shrink-to-fit.
- Charts: pie, area, scatter, combo, secondary axis, data labels, trendlines.
- Virtualized grid for 10k+ rows and low-end devices.
- Sheet/workbook protection and hidden rows/columns.
- Comments/notes on cells.
- Print layout: print area, print titles, headers/footers, scaling, page breaks.
- XLSX fidelity for formulas, styles, merges, dates and number formats.

**P1 — competitive**

- Tables with structured references and banded rows.
- Pivot tables and pivot charts.
- Slicers and timeline filters.
- Conditional formatting: formula-based rules, top/bottom, duplicates, icon sets, gradient data bars.
- Sparklines.
- Goal seek, solver, scenario manager, data tables.
- Remove duplicates, text-to-columns, flash fill.
- Consolidate workbooks and external links.
- Power Query-equivalent data import (CSV/JSON/web/database).
- Full chart authoring and chart styles.
- Images, shapes, text boxes, SmartArt, equations.
- Comments, track changes, co-authoring, version history.
- Workbook themes and cell styles.
- Locale-aware date/currency/accounting formats.

**P2 — deep parity**

- Full statistical/engineering/database function families.
- 1M-row practical model, multi-threaded calculation, calculation options.
- Macros/VBA and add-ins: out of scope.
- Advanced pivot calculations and data model.
- External OLAP/data connections.
- Full Excel chart object parity.
- Power Pivot-level modelling.

---

## 4. Slides (PowerPoint / Impress parity)

### Current strengths
16:9 canvas, 4 layouts, 5 themes, title/body, text boxes, 6 shapes, images, notes, 3 transitions, presenter overlay, PPTX/JSON, print/PDF.

### Missing features

**P0 — credible**

- Slide masters and multiple layouts with placeholders.
- Theme editor: theme fonts, colours, background styles.
- Rich text: runs, bullets/numbering, indentation, line spacing, autofit.
- Full shape library, connectors, grouping, alignment/distribute, z-order, rotate/flip.
- Image crop, mask, transparency, effects and alt text.
- Tables and charts on slides.
- SmartArt-equivalent diagrams and icons.
- More transitions and entrance animations.
- Presenter view: current/next slide, notes, timer, annotations, black/white screen.
- Speaker notes printing and handouts.
- Grid, guides, rulers, snapping and format painter.
- Slide sections and custom shows.
- PPTX fidelity for text, images, shapes, notes and basic layouts.
- PDF export with notes/handouts.
- Comments and version history.
- Template gallery with academic/institution themes.

**P1 — competitive**

- Full animation pane: entrance/emphasis/exit, timing, delays, triggers, reorder.
- Motion paths and morph.
- Rehearse timings and record slideshow.
- Export to video/GIF.
- Audience display and presenter remote.
- Media: audio/video, captions, screen recording.
- Image effects, gradients, shadows, 3D, pattern fills.
- Equations, charts, tables and diagram authoring.
- Format painter, eyedropper, align/distribute.
- Slide zoom/summary zoom.
- Co-authoring and sharing/permissions.
- Accessibility checker and alt text.
- PPTX masters/placeholders/animations/media fidelity.

**P2 — deep parity**

- Advanced animation and morph parity.
- Broadcast/remote presenting.
- Full SmartArt and 3D model support.
- Advanced media editing.
- PowerPoint add-ins: out of scope.
- Desktop-class video export pipeline.

---

## 5. Platform features shared with Office/WPS

| Area | Missing | Priority |
|---|---|---|
| File manager | Folders, tags, search, recent/shared/trash, restore, export-all | P0 |
| Sharing | Links, course-scoped sharing, view-only, revocation, permissions | P1 |
| Review | Comments, mentions, notifications, track changes, compare/merge | P0 docs, P1 rest |
| Version history | Per-save snapshots, restore, retention | P0 |
| Templates | Academic templates, institution branding, themes, style sets | P1 |
| Clipboard | Rich paste options, paste special, format painter, drag/drop | P1 |
| Keyboard/UI | Full shortcut map, command search, contextual ribbon, mini toolbar | P1 |
| Accessibility | WCAG 2.2 AA, screen reader, keyboard, tagged PDF | P1 |
| i18n | Locale packs, RTL, localized formats, paper sizes | P1 |
| Mobile/offline | PWA, IndexedDB, background sync, touch editing | P0/P1 |
| AI | Drafting, summarising, formula help, slide generation, data analysis | P2 |
| Admin | Tenancy, quotas, audit, retention, backup/restore | P1/P2 |

---

## 6. Architecture implications

Feature parity changes the architecture, not just the toolbar.

1. **Writer needs a layout engine.** Browser CSS is not a pagination engine. Use fast in-editor approximate layout and authoritative server-side PDF/ODF layout through LibreOffice. Long term, a dedicated layout service is the only way to match Word's page model.
2. **Calc needs a real calculation engine.** Expand the current TypeScript engine with a dependency graph, cross-sheet references, dynamic arrays and function families. Port semantics from OpenOffice's Calc interpreter, not the C++ implementation. Consider a Web Worker or WASM engine for large sheets.
3. **Slides need a scene graph and master inheritance.** A canvas with absolutely positioned elements is not a presentation engine. Add slide masters, placeholders, text autofit and a proper shape/media model.
4. **Fonts are infrastructure.** A versioned metric-compatible pack must be installed in the browser, the API and the conversion workers. Export reproducibility depends on it.
5. **Interop is a test discipline.** Build a fixture corpus of real DOCX/XLSX/PPTX/PDF files and score round-trips. No feature is "done" until the files open without repair prompts.
6. **Collaboration comes after versioning.** Comments/sharing/version history first; real-time co-authoring later with a CRDT-ready document model.
7. **Keep services separate.** Portal, Office web, Office API, conversion workers, asset storage and future collaboration/search services stay independently deployable behind versioned contracts.

---

## 7. Recommended order

### Level 1 — Credible academic office
- Fix the save/sync/security foundation (see the main roadmap Phase 0–1).
- Font pack + metric-compatible substitution.
- Writer: styles, real pagination, sections, footnotes, comments, track changes.
- Sheets: formula expansion, named ranges, data validation, freeze panes, virtualization.
- Slides: masters, layouts, theme editor, richer text/shapes, presenter view.
- Round-trip fixtures for DOCX/XLSX/PPTX/PDF.

### Level 2 — Competitive with WPS for academic work
- Writer: TOC, citations, equations, compare/merge, mail merge.
- Sheets: pivot tables, advanced charts, conditional formatting, goal seek/solver.
- Slides: animations, media, recording, export video.
- Sharing, permissions, version history, comments.
- Full keyboard/ribbon shell, accessibility and locale packs.

### Level 3 — Deep Office parity
- Advanced layout, long documents, bibliography, forms.
- Full formula families and large-model performance.
- Advanced animation/morph, media editing, full PPTX fidelity.
- Co-authoring at scale, enterprise admin and retention.
- Macros and add-ins remain out of scope unless the market requires them.

---

## 8. OpenOffice source map

Use the source as a semantic reference, not as code to port.

| Area | Reference |
|---|---|
| Writer | `main/sw`, `main/writerfilter` (DOCX), `main/xmloff` (ODF) |
| Equations | `main/starmath` |
| Rich text | `main/editeng` |
| Drawing/shapes | `main/svx` |
| Calc formulas | `main/sc/source/core/tool/interpr*.cxx` |
| Charts | `main/chart2` |
| Impress | `main/sd`, `main/sdext`, `main/animations`, `main/avmedia` |
| OOXML | `main/oox`, `main/writerfilter` |
| Language tools | `main/linguistic`, `main/i18npool` |
| Fonts | OpenOffice bundles OpenSymbol only; do not rely on system fonts |
