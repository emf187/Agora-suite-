# Apache OpenOffice — architecture assessment for Agora Office

Source inspected: `C:\Users\Mike Edeimu\Downloads\openoffice-trunk\openoffice-trunk`
(63,215 files overall, `main/` modules).

## 1. What the code actually is

| Area | Module | Files | C++ (.cxx) | Headers (.hxx) |
|---|---|---:|---:|---:|
| Writer | `main/sw` | 2,258 | 843 | 818 |
| Calc | `main/sc` | 1,874 | 692 | 629 |
| Impress | `main/sd` | 1,159 | 436 | 446 |
| Document shell | `main/sfx2` | 563 | 209 | 228 |
| Widgets / graphics | `main/vcl` | 1,189 | 361 | 283 |
| ODF filters | `main/xmloff` | 791 | 358 | 396 |
| OOXML low-level | `main/oox` | 538 | 248 | 253 |
| DOCX import mapping | `main/writerfilter` | 375 | 93 | 99 |
| UNO API definitions | `main/offapi` | 3,799 | — | 3,779 `.idl` |

Evidence of scale:

- Calc's formula evaluator is split across `sc/source/core/tool/interpr1..6.cxx`
  plus `sc/source/core/inc/interpre.hxx`: **22,380 lines** in the six `.cxx`
  files, with a 901-line interpreter header.
- `sc/inc/document.hxx` is 1,613 lines; `sw/inc/doc.hxx` is 1,901 lines;
  `sfx2/inc/sfx2/objsh.hxx` defines the document-shell base used by all apps.
- The UI is VCL (native widgets), not HTML. There is no web renderer, and no
  maintained WASM target in this repository.

Architecture: a UNO component system. Applications are UNO services loaded by
`soffice.bin`; documents are `SfxObjectShell` subclasses (`SwDocShell`,
`ScDocShell`, `SdDocShell`); file filters are UNO services registered through
`filter/source/config/fragments`; the UI is VCL.

## 2. File-format reality check

The filter fragments are the authoritative capability list. For the OOXML
formats in this tree:

| Filter fragment | Flags |
|---|---|
| `MS_Word_2007_XML.xcu` | `IMPORT ALIEN 3RDPARTYFILTER` |
| `Calc_MS_Excel_2007_XML.xcu` | `IMPORT ALIEN 3RDPARTYFILTER PREFERRED` |
| `impress_MS_PowerPoint_2007_XML.xcu` | `IMPORT ALIEN 3RDPARTYFILTER PREFERRED` |

No matching `EXPORT` fragments exist for DOCX/XLSX/PPTX. PDF filters do carry
`EXPORT` (`writer_pdf_Export`, `calc_pdf_Export`, `impress_pdf_Export`).
**Conclusion: Apache OpenOffice opens modern Office files but does not write
them; it writes PDF, ODF and legacy binary formats.**

Impress binary PPT export lives in `sd/source/filter/eppt`; ODF in
`sd/source/filter/xml`; Calc has `sc/source/filter/excel`, `.../xml`, `.../html`
and `.../csv`; Writer has `sw/source/filter/ww8` (legacy Word) and `writerfilter`
(DOCX import). `oox` contains the DrawingML/XLS/PPT import machinery.

## 3. Licensing and trademark

- Root `LICENSE`: Apache License 2.0.
- `NOTICE`: Apache Software Foundation 2011–2026, plus Oracle (2000–2011) and
  IBM (2003, 2012); bundled Apache projects (Lucene, APR, Commons, POI-derived
  encryption code) and third-party libraries each carry their own notices.
- Redistributing an AOO-derived binary requires preserving `LICENSE`, `NOTICE`
  and bundled third-party notices.
- "Apache OpenOffice" is an Apache trademark; an independent product must not
  present itself as OpenOffice.
- LibreOffice (the fork) is mostly MPL-2.0/LGPLv3 and is more actively
  developed, with OOXML export. Invoking its binary from Agora is normal use.

## 4. Reuse decision

| Option | Verdict |
|---|---|
| Compile OpenOffice to WebAssembly and embed Writer/Calc/Impress | Rejected. No maintained web/WASM target; VCL/UNO desktop dependencies; years of work. |
| Port the editors' C++ to TypeScript | Rejected. Enormous and would reproduce decades of bugs. |
| Reuse UNO API from the browser | Rejected for the first version. UNO is a native binary bridge; requires a stateful server per session. |
| **Run soffice headless as a document engine** | **Chosen.** Real AOO/LO filters, PDF/ODF fidelity, modest operational cost. |
| Use AOO source as a semantic reference | Adopted selectively: formula function behavior, OOXML filter expectations, security posture. No code copied into the UI. |

## 5. Implemented architecture

```mermaid
flowchart LR
  UI["React editors\nDocuments · Sheets · Slides"] -->|"HTTP :8100"| E["office-engine\nFastAPI"]
  E -->|"subprocess, no shell\nmacro security 3, 90 s"| S["soffice --headless\nAOO or LibreOffice"]
  E -->|native| X["openpyxl / python-pptx\nXLSX + PPTX"]
```

- UI: keeps live editing, autosave, formulas, slides and the design system.
- Engine: `/convert`, `/health`, `/import/xlsx`, `/import/pptx`,
  `/export/xlsx`, `/export/pptx`.
- AOO capabilities are detected, not assumed: if the binary is AOO, DOCX/XLSX/
  PPTX export is hidden; PDF/ODF/legacy export is offered. With LibreOffice,
  modern Office export appears.
- Native XLSX/PPTX endpoints fill the gap AOO's import-only OOXML filters leave.

## 6. Security posture

- Dedicated profile with macro security level 3; headless/no-restore flags;
  `-env:UserInstallation` isolated.
- No shell; fixed argv; sanitized filenames; extension allowlist.
- 25 MB cap, 90 s timeout, concurrency limit, random temp dir per job with
  cleanup.
- Container or low-privilege account recommended; never expose 8100 publicly
  without auth/rate limiting. Macros in hostile documents remain a risk even
  with the profile; sandboxing is the real boundary.

## 7. What this means for "same feature set as MS Office"

The engine raises file fidelity and adds real Office-format import/export, but
it does not turn the React editors into Word/Excel/PowerPoint. Remaining gaps
are unchanged: track changes, comments, footnotes, equations, pivot tables,
advanced charts, animations, and true layout pagination. A future UNO bridge
could manipulate ODF documents server-side for higher fidelity, but it would
make the product stateful and much heavier.

The honest architecture is: **modern web UI + OpenOffice/LibreOffice engine for
formats and conversion**, not a browser port of OpenOffice.
