import { Eye, FileJson, Lock, ServerOff, ShieldCheck } from 'lucide-react';

export function PrivacyView() {
  const principles = [
    {
      icon: ServerOff,
      title: 'Zero Documents Stored',
      body: 'Every uploaded Word (.docx) file, composed manuscript, reference list, table, embedded image, and generated download is processed entirely inside your web browser. Optional Compose drafts stay strictly on your device in browser storage or as a downloaded .formattix.json file—never on any server.',
    },
    {
      icon: Lock,
      title: 'Minimal Activity Audit Log',
      body: 'When you sign in with Google to perform an operation (upload, download, or citation import), only your verified email address, account display name, timestamp, and the type of operation performed (e.g., APA 7 Template Download) are recorded.',
    },
    {
      icon: Eye,
      title: 'Free Browsing, Admin-Approved Uploads & Downloads',
      body: 'Anyone may freely explore the home page, browse template previews, inspect the APA 7 and MLA 9 Style Guides, and read the User Manual without logging in. Uploading or downloading any file (.docx, .formattix.json, .style.json, .bib/.ris/.csv, images, PDF manual, CSV template, or change reports) requires Google Sign-In AND explicit administrator approval.',
    },
    {
      icon: ShieldCheck,
      title: 'Strict Administrator Access',
      body: 'Activity logs are protected by server-enforced Firestore security rules. Only the designated verified administrator account can view or manage operational timestamps. No third-party user can view another user’s activity.',
    },
  ];

  return (
    <div className="mx-auto max-w-[1000px] px-6 py-10">
      <div className="mb-8 max-w-2xl">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-[var(--color-brand-navy)] text-balance">
          Privacy &amp; Data Policy
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--color-ink-muted)]">
          Formattix is built on a privacy-first architecture. Your academic work and manuscripts stay exclusively on your device.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {principles.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className="rounded-xl border border-[var(--color-line)] bg-white p-6"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--color-brand-teal-soft)] text-[var(--color-brand-teal-dark)]">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <h2 className="mt-4 text-base font-semibold text-[var(--color-brand-navy)]">
                {item.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--color-ink-muted)]">
                {item.body}
              </p>
            </div>
          );
        })}
      </div>

      <div className="mt-8 rounded-xl border border-[var(--color-line)] bg-white p-6">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--color-brand-teal-soft)] text-[var(--color-brand-teal-dark)]">
            <FileJson className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-[var(--color-brand-navy)]">
              Portable Draft Files (.formattix.json) — Storage &amp; Encryption
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-[var(--color-ink-muted)]">
              Because Formattix never stores manuscripts on any server, unfinished Compose drafts can be kept across sessions in two purely local ways:
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-5 text-sm sm:grid-cols-2">
          <div className="rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-subtle)]/60 p-4">
            <h3 className="font-semibold text-[var(--color-brand-navy)]">
              How .formattix.json Files Are Stored
            </h3>
            <ul className="mt-2 space-y-1.5 text-[var(--color-ink-muted)] list-disc pl-5">
              <li>
                Downloaded directly to your own device (or any personal cloud folder you choose) containing your manuscript details, text, tables, embedded images, and references.
              </li>
              <li>
                Never uploaded to, read by, or indexed on Formattix servers. When you resume a draft, the file is read locally in browser memory.
              </li>
              <li>
                Separately, an automatic working copy is saved in your browser&apos;s local storage (<span className="font-mono text-xs">localStorage</span>) on the same device only. It is unencrypted by the app and can be erased anytime by clicking <strong>Clear</strong> in Compose.
              </li>
            </ul>
          </div>

          <div className="rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-subtle)]/60 p-4">
            <h3 className="font-semibold text-[var(--color-brand-teal-dark)]">
              How .formattix.json Encryption Works
            </h3>
            <ul className="mt-2 space-y-1.5 text-[var(--color-ink-muted)] list-disc pl-5">
              <li>
                Passphrase encryption is enabled by default when saving a <span className="font-mono text-xs">.formattix.json</span> draft.
              </li>
              <li>
                The entire draft payload is encrypted inside your browser using the Web Crypto API: <strong>AES-256-GCM</strong> authenticated encryption with a 256-bit key derived via <strong>PBKDF2-SHA256</strong> (250,000 iterations) and a unique random 16-byte salt and 12-byte IV on every save.
              </li>
              <li>
                Formattix never transmits or stores your passphrase—so forgotten passphrases cannot be reset or recovered.
              </li>
              <li>
                If you explicitly uncheck encryption, the file is saved as readable plain JSON on your device instead.
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div className="mt-8 rounded-xl border border-[var(--color-line)] bg-white p-6">
        <h2 className="text-sm font-semibold text-[var(--color-brand-navy)]">
          Summary of What Is &amp; Is Not Recorded
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-6 text-sm sm:grid-cols-2">
          <div>
            <div className="font-semibold text-[var(--color-brand-teal-dark)]">Recorded (Audit Log Only)</div>
            <ul className="mt-2 space-y-1.5 text-[var(--color-ink-muted)] list-disc pl-5">
              <li>Verified Google account email &amp; display name</li>
              <li>
                Approval status (<span className="font-mono text-xs">pending</span>,{' '}
                <span className="font-mono text-xs">approved</span>, or{' '}
                <span className="font-mono text-xs">rejected</span>) and optional short admin note
              </li>
              <li>Server-generated timestamp of the operation</li>
              <li>Job type (e.g., upload, template download, formatted export)</li>
              <li>Selected base style profile (APA 7, MLA 9, or Custom Format base)</li>
            </ul>
          </div>
          <div>
            <div className="font-semibold text-[var(--color-brand-navy)]">Never Collected or Stored</div>
            <ul className="mt-2 space-y-1.5 text-[var(--color-ink-muted)] list-disc pl-5">
              <li>Uploaded or exported .docx files</li>
              <li>Saved or resumed .formattix.json draft files and encryption passphrases</li>
              <li>Manuscript text, titles, abstracts, or citations</li>
              <li>Embedded images, tables, or footnotes</li>
              <li>Google passwords or third-party account tokens</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
