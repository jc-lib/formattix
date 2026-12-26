import { ArrowRight, Download, FileCheck2, FileText, LayoutTemplate, Sparkles } from 'lucide-react';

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
    <div className="relative overflow-hidden bg-gradient-to-br from-[#FFFFFF] via-[#F0F8FF] to-[#E3FBF8]">
      {/* Soft luminous ambient glow accents */}
      <div
        className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-[#38BDF8]/20 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute top-10 right-[-6rem] h-96 w-96 rounded-full bg-[#2DD4CF]/25 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute bottom-0 left-1/3 h-64 w-64 rounded-full bg-[#60A5FA]/15 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative mx-auto max-w-[1440px] px-6 py-7 lg:py-10">
        {/* Main Split Hero */}
        <section className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Left: Hero Text & Actions */}
          <div className="lg:col-span-5 space-y-4">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#99E6E2] bg-white/90 px-3 py-1 text-[11px] font-semibold tracking-wide text-[#007A82] shadow-[0_2px_10px_rgba(0,166,166,0.12)]">
              <Sparkles className="h-3.5 w-3.5 text-[#00A6A6]" aria-hidden="true" />
              <span>Privacy-First Academic Document Studio</span>
            </div>

            <h1 className="font-display text-[clamp(2.2rem,3.6vw,3.25rem)] font-semibold leading-[1.06] tracking-tight text-[var(--color-brand-navy)] text-balance">
              Your Document.{' '}
              <span className="bg-gradient-to-r from-[#0052A5] via-[#007A82] to-[#00A6A6] bg-clip-text text-transparent">
                The Right Style.
              </span>
            </h1>

            <div className="space-y-3 text-[15px] leading-[1.6] max-w-[54ch]">
              <p className="font-medium text-[#0D2B54]">
                Turn unformatted Word documents into well-structured, professionally formatted documents using established academic and publication style guidelines.
              </p>
              <p className="font-medium text-[#00646E]">
                <strong className="font-bold text-[#061E45]">FORMATTIX</strong> brings consistency to formatting and presentation, helping you prepare documents with greater clarity and confidence.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={onOpenFormatter}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#061E45] via-[#0052A5] to-[#007A82] px-5 py-3 text-sm font-semibold text-white shadow-[0_8px_22px_rgba(0,82,165,0.28)] transition-all hover:shadow-[0_10px_28px_rgba(0,122,130,0.34)] hover:-translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand-teal)] focus-visible:ring-offset-2"
              >
                <FileCheck2 className="h-4 w-4 text-[#5EEAD4]" aria-hidden="true" />
                <span>Format a .docx File</span>
              </button>

              <button
                type="button"
                onClick={onOpenTemplates}
                className="inline-flex items-center gap-2 rounded-xl border border-[#A5C6E8] bg-white px-5 py-3 text-sm font-semibold text-[var(--color-brand-navy)] shadow-[0_3px_12px_rgba(6,30,69,0.06)] transition-all hover:border-[#00A6A6] hover:bg-[#F0FCFC] hover:text-[#0052A5] hover:-translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand-teal)] focus-visible:ring-offset-2"
              >
                <LayoutTemplate className="h-4 w-4 text-[#007A82]" aria-hidden="true" />
                <span>Browse Templates</span>
              </button>
            </div>
          </div>

          {/* Right: Crisp luminous hero visual card */}
          <div className="lg:col-span-7">
            <div className="overflow-hidden rounded-2xl border border-[#CCE7EC] bg-white shadow-[0_18px_46px_rgba(0,82,165,0.14)] ring-1 ring-white">
              {/* Thin bright accent top ribbon */}
              <div className="h-1.5 w-full bg-gradient-to-r from-[#0052A5] via-[#00A6A6] to-[#2DD4CF]" aria-hidden="true" />

              {/* Band 1: Exact official Formattix stacked logo */}
              <div className="flex justify-center border-b border-[#E3EEF7] bg-gradient-to-b from-[#FFFFFF] to-[#F7FCFF] px-6 pt-3 pb-2">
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

              {/* Band 2: Transformation illustration */}
              <div className="bg-gradient-to-b from-[#F4FAFF] to-[#E6F7F7] px-3 pt-2 pb-1 sm:px-5">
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

        {/* Bright Elevated Workflow Overview Cards */}
        <section className="mt-9 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <button
            type="button"
            onClick={onOpenTemplates}
            className="group flex flex-col items-start rounded-2xl border border-[#BFEAE7] bg-white/95 p-5 text-left shadow-[0_6px_20px_rgba(0,122,130,0.08)] transition-all hover:-translate-y-1 hover:border-[#00A6A6] hover:shadow-[0_12px_28px_rgba(0,122,130,0.16)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand-teal)]"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#00A6A6] to-[#007A82] text-white shadow-[0_4px_12px_rgba(0,166,166,0.3)]">
              <Download className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-base font-semibold text-[var(--color-brand-navy)] group-hover:text-[#007A82] transition-colors">
              01. Publication-Ready Templates
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-ink-muted)]">
              Download pre-formatted Word starter documents aligned with established academic and publication guidelines.
            </p>
            <span className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#007A82]">
              <span>Explore Templates</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" aria-hidden="true" />
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenCompose}
            className="group flex flex-col items-start rounded-2xl border border-[#C6DCF7] bg-white/95 p-5 text-left shadow-[0_6px_20px_rgba(0,82,165,0.08)] transition-all hover:-translate-y-1 hover:border-[#0070C9] hover:shadow-[0_12px_28px_rgba(0,82,165,0.16)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand-teal)]"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#0070C9] to-[#0052A5] text-white shadow-[0_4px_12px_rgba(0,82,165,0.3)]">
              <LayoutTemplate className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-base font-semibold text-[var(--color-brand-navy)] group-hover:text-[#0052A5] transition-colors">
              02. Compose Manuscript
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-ink-muted)]">
              Enter publication details, multiple authors, structured headings, tables, figures, and sources to export a formatted .docx file.
            </p>
            <span className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0052A5]">
              <span>Open Compose</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" aria-hidden="true" />
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenFormatter}
            className="group flex flex-col items-start rounded-2xl border border-[#C7E7FA] bg-white/95 p-5 text-left shadow-[0_6px_20px_rgba(2,132,199,0.08)] transition-all hover:-translate-y-1 hover:border-[#0284C7] hover:shadow-[0_12px_28px_rgba(2,132,199,0.16)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand-teal)]"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#0EA5E9] to-[#0284C7] text-white shadow-[0_4px_12px_rgba(2,132,199,0.3)]">
              <FileCheck2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-base font-semibold text-[var(--color-brand-navy)] group-hover:text-[#0284C7] transition-colors">
              03. Upload &amp; Format .docx
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-ink-muted)]">
              Normalize margins, spacing, headers, headings, citations, and captions while keeping embedded media and tables intact.
            </p>
            <span className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0284C7]">
              <span>Format a Document</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" aria-hidden="true" />
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenGuide}
            className="group flex flex-col items-start rounded-2xl border border-[#CFD8F8] bg-white/95 p-5 text-left shadow-[0_6px_20px_rgba(67,56,202,0.08)] transition-all hover:-translate-y-1 hover:border-[#4F46E5] hover:shadow-[0_12px_28px_rgba(67,56,202,0.15)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand-teal)]"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#4F46E5] to-[#061E45] text-white shadow-[0_4px_12px_rgba(79,70,229,0.28)]">
              <FileText className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-base font-semibold text-[var(--color-brand-navy)] group-hover:text-[#4F46E5] transition-colors">
              04. Style Guides &amp; Rules
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-ink-muted)]">
              Review collapsible formatting specifications and links to official academic and publication style manuals.
            </p>
            <span className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#4F46E5]">
              <span>View Style Guides</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" aria-hidden="true" />
            </span>
          </button>
        </section>
      </div>
    </div>
  );
}
