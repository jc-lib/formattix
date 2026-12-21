import { ArrowRight, Download, FileCheck2, FileText, LayoutTemplate } from 'lucide-react';

const HERO_IMAGE_SRC = `${import.meta.env.BASE_URL}assets/aistudio/From_Messy_to_Formatted_46856646.png`;
const OFFICIAL_LOGO_SRC = `${import.meta.env.BASE_URL}assets/aistudio/Formattix__Clean__Consistent__Compliant__1__fa41b4c4.png`;

interface HeroSectionProps {
  onOpenTemplates: () => void;
  onOpenCompose: () => void;
  onOpenFormatter: () => void;
  onOpenGuide: () => void;
}

export function HeroSection({
  onOpenTemplates,
  onOpenCompose,
  onOpenFormatter,
  onOpenGuide,
}: HeroSectionProps) {
  return (
    <div className="mx-auto max-w-[1440px] px-6 py-5 lg:py-7">
      {/* Main Split Hero */}
      <section className="grid grid-cols-1 items-center gap-7 lg:grid-cols-12 lg:gap-10">
        {/* Left: Hero Text & Actions */}
        <div className="lg:col-span-5 space-y-4">
          <h1 className="font-display text-[clamp(2.1rem,3.4vw,3.1rem)] font-semibold leading-[1.06] tracking-tight text-[var(--color-brand-navy)] text-balance">
            Your Document. The Right Style.
          </h1>

          <div className="space-y-3 text-[15px] leading-[1.6] max-w-[54ch]">
            <p className="font-medium text-[#0D2B54]">
              Turn unformatted Word documents into well-structured, professionally formatted documents using established academic and publication style guidelines.
            </p>
            <p className="font-medium text-[#00646E]">
              <strong className="font-bold text-[#061E45]">FORMATTIX</strong> brings consistency to formatting and presentation, helping you prepare documents with greater clarity and confidence.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onOpenFormatter}
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--color-brand-navy)] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(6,30,69,0.2)] transition-colors hover:bg-[var(--color-brand-blue)] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand-teal)] focus-visible:ring-offset-2"
            >
              <FileCheck2 className="h-4 w-4 text-[#2DD4CF]" aria-hidden="true" />
              <span>Format a .docx File</span>
            </button>

            <button
              type="button"
              onClick={onOpenTemplates}
              className="inline-flex items-center gap-2 rounded-lg border border-[var(--color-line-strong)] bg-white px-5 py-2.5 text-sm font-semibold text-[var(--color-brand-navy)] transition-colors hover:border-[var(--color-brand-blue)] hover:text-[var(--color-brand-blue)] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand-teal)] focus-visible:ring-offset-2"
            >
              <LayoutTemplate className="h-4 w-4 text-[var(--color-brand-blue)]" aria-hidden="true" />
              <span>Browse Templates</span>
            </button>
          </div>
        </div>

        {/* Right: Tightly cropped hero visual pairing the EXACT official logo above the transformation graphic */}
        <div className="lg:col-span-7">
          <div className="overflow-hidden rounded-2xl border border-[var(--color-line)] bg-white shadow-[0_12px_34px_rgba(6,30,69,0.10)]">
            {/* Band 1: Exact official Formattix stacked logo (tightly cropped, zero whitespace) */}
            <div className="flex justify-center border-b border-[var(--color-line)]/70 bg-gradient-to-b from-[#FFFFFF] to-[#F7FBFF] px-6 pt-3 pb-2">
              <div
                className="relative w-full max-w-[270px] overflow-hidden"
                style={{ aspectRatio: '2.08 / 1' }}
              >
                <img
                  src={OFFICIAL_LOGO_SRC}
                  alt="Official Formattix logo"
                  referrerPolicy="no-referrer"
                  className="pointer-events-none absolute left-[-9.5%] top-[-16.7%] w-[119%] max-w-none mix-blend-multiply select-none"
                />
              </div>
            </div>

            {/* Band 2: Tightly cropped messy -> formatted transformation illustration (outer whitespace and mismatched top logo removed) */}
            <div className="bg-gradient-to-b from-[#F5FAFF] to-[#EAF3FB] px-3 pt-2 pb-1 sm:px-5">
              <div
                className="relative w-full overflow-hidden"
                style={{ aspectRatio: '2.89 / 1' }}
              >
                <img
                  src={HERO_IMAGE_SRC}
                  alt="Transformation from an unformatted Word document into a cleanly formatted style-compliant manuscript"
                  referrerPolicy="no-referrer"
                  className="pointer-events-none absolute left-[-9.1%] top-[-61%] w-[113.64%] max-w-none mix-blend-multiply select-none"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Clean Workflow Overview Strip (visible without scrolling) */}
      <section className="mt-7 grid grid-cols-1 gap-6 border-t border-[var(--color-line)] pt-6 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={onOpenTemplates}
          className="group flex flex-col items-start text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand-teal)] rounded-lg p-1 -m-1"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--color-brand-teal-soft)] text-[var(--color-brand-teal-dark)]">
            <Download className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 className="mt-3.5 text-base font-semibold text-[var(--color-brand-navy)] group-hover:text-[var(--color-brand-blue)] transition-colors">
            01. Publication-Ready Templates
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-ink-muted)]">
            Download pre-formatted Word starter documents aligned with established academic and publication guidelines.
          </p>
          <span className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-brand-blue)]">
            <span>Explore Templates</span>
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenCompose}
          className="group flex flex-col items-start text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand-teal)] rounded-lg p-1 -m-1"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--color-brand-teal-soft)] text-[var(--color-brand-blue)]">
            <LayoutTemplate className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 className="mt-3.5 text-base font-semibold text-[var(--color-brand-navy)] group-hover:text-[var(--color-brand-blue)] transition-colors">
            02. Compose Manuscript
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-ink-muted)]">
            Enter publication details, multiple authors, structured headings, tables, figures, and sources to export a formatted .docx file.
          </p>
          <span className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-brand-blue)]">
            <span>Open Compose</span>
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenFormatter}
          className="group flex flex-col items-start text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand-teal)] rounded-lg p-1 -m-1"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--color-accent-soft)] text-[var(--color-brand-blue)]">
            <FileCheck2 className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 className="mt-3.5 text-base font-semibold text-[var(--color-brand-navy)] group-hover:text-[var(--color-brand-blue)] transition-colors">
            03. Upload &amp; Format .docx
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-ink-muted)]">
            Normalize margins, spacing, headers, headings, citations, and captions while keeping embedded media and tables intact.
          </p>
          <span className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-brand-blue)]">
            <span>Format a Document</span>
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenGuide}
          className="group flex flex-col items-start text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand-teal)] rounded-lg p-1 -m-1"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--color-surface-subtle)] text-[var(--color-brand-navy)] border border-[var(--color-line)]">
            <FileText className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 className="mt-3.5 text-base font-semibold text-[var(--color-brand-navy)] group-hover:text-[var(--color-brand-blue)] transition-colors">
            04. Style Guides &amp; Rules
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-ink-muted)]">
            Review collapsible formatting specifications and links to official academic and publication style manuals.
          </p>
          <span className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-brand-blue)]">
            <span>View Style Guides</span>
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </span>
        </button>
      </section>
    </div>
  );
}
