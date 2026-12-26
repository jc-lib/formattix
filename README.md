# Formattix — Clean. Consistent. Compliant.

A privacy-first, browser-side academic document studio for **APA 7th Edition**, **MLA 9th Edition**, and **Custom Format (Journal / Conference)** profiles. Generate customized `.docx` templates, compose manuscripts with live preview, import BibTeX/RIS/CSV citations, and format existing Word documents—with zero server-side document storage.

## Key Features

- **Templates Studio** — Choose your style (`APA 7`, `MLA 9`, or `Custom Format`), publication type (Student Paper, Research Article, Thesis, Dissertation, Project Report, Book Chapter, or Conference Paper), optional sections, and optional pre-filled metadata to download a properly formatted `.docx` skeleton.
- **Custom Format Builder (Journal / Conference)** — Paste submission guidelines for zero-API deterministic extraction, pick built-in presets (Double-Blind Journal, 2-Column Conference, Monograph, Review Manuscript), export/import `.style.json` profiles, and configure margins, spacing, columns, alignment, line numbers, numbered headings, `[1]` numbered citations, word/keyword limits, and required declarations.
- **Compose Studio** — Build structured manuscripts with Headings Levels 1–5, paragraphs, block quotes, tables with notes/sources, figures/images, Quick Paste shortcuts, an optional Show/Hide sticky live preview pane, and clean `.docx` export.
- **Encrypted Local Drafts (`.formattix.json`)** — Auto-saves a working copy in browser `localStorage` and exports portable `.formattix.json` backups encrypted locally by default using Web Crypto **AES-256-GCM** + **PBKDF2-SHA256** (250,000 iterations).
- **Format Existing `.docx` Files** — Upload a `.docx` manuscript, convert between **APA 7** and **MLA 9** using italic-aware XML parsing, inspect flagged citations, download the formatted `.docx`, and export a plain-text change report (`.txt`).
- **Bulk Citation Import** — Upload or paste **BibTeX (`.bib`)**, **RIS (`.ris`)**, or **CSV (`.csv`)** references in both Compose and Format, complete with a downloadable CSV template.
- **Built-in Style Guides & User Manual** — Interactive side-by-side APA 7 vs. MLA 9 reference tables, searchable section-wise User Manual, and direct links to official external manuals (APA Style, MLA Style Center, Purdue OWL, Douglas College Library, and DOI.org).

## Privacy & Security

- **Zero document storage:** Uploaded `.docx` files, composed text, images, tables, citations, and `.formattix.json` drafts stay strictly inside your browser and device.
- **Passphrase encryption:** Draft passphrases are never transmitted or stored—forgotten passphrases cannot be recovered.
- **Admin approval & minimal audit log:** Browsing, live previews, Style Guides, and reading the User Manual work without signing in. **All uploads and downloads** (`.docx`, `.formattix.json`, `.style.json`, `.bib`/`.ris`/`.csv`, images, User Manual PDF, CSV template, and change reports) require Google Sign-In **and** explicit administrator approval (`user_approvals/{uid}.status == "approved"`), enforced both in the UI and by Firestore security rules. Only the verified email, display name, approval status, timestamp, operation type, and base style profile (`apa7`, `mla9`, or `none`) are stored in Firestore under administrator-only management rules.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons
- **Document Processing:** [`docx`](https://github.com/dolanmiu/docx) & [`jszip`](https://github.com/Stuk/jszip) (100% client-side)
- **Authentication & Audit Log:** Firebase Auth (Google Sign-In) & Cloud Firestore

## Getting Started

### Prerequisites

- Node.js 20+ (or Bun)
- A Firebase project configured for Google Sign-In and Firestore (if deploying your own instance)

### Local Development

```bash
# Install dependencies
npm install

# Start the development server (runs on http://localhost:3000)
npm run dev
```

### Build & Type Check

```bash
# Run TypeScript check
npm run lint

# Build production bundle
npm run build

# Preview production build
npm run preview
```

### Environment Variables

Copy `.env.example` to `.env` if you need local environment overrides. Never commit `.env` files or private keys. Client Firebase settings are stored in `firebase-applet-config.json` and protected by `firestore.rules`.

## External Style References

- [APA Style — Style and Grammar Guidelines](https://apastyle.apa.org/style-grammar-guidelines)
- [Purdue OWL — APA 7th Edition Guide](https://owl.purdue.edu/owl/research_and_citation/apa_style/apa_formatting_and_style_guide/index.html)
- [MLA Style Center — Formatting Papers](https://style.mla.org/formatting-papers/)
- [Purdue OWL — MLA 9th Edition Guide](https://owl.purdue.edu/owl/research_and_citation/mla_style/mla_formatting_and_style_guide/index.html)
- [Purdue OWL — MLA 9 Slide Presentation](https://owl.purdue.edu/owl/research_and_citation/mla_style/mla_formatting_and_style_guide/mla_powerpoint_presentation.html)
- [Douglas College Library — Cite Your Sources (MLA 9)](https://library.douglascollege.ca/cite-your-sources)
- [International DOI Foundation](https://www.doi.org/)

## License & Attribution

&copy; 2026 | Designed &amp; Developed by **Dr Joydip Chandra**
