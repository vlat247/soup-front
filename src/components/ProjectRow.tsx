import type { Project } from "@/lib/types";
import { statusGroup } from "@/lib/status";
import { projectHref } from "@/lib/useHashRoute";
import { DataImage } from "./ui";

interface Props {
  project: Project;
  number: number; // position on the page, 1-based
  parent?: Project; // resolved parent, only if it exists in the data
}

/**
 * One project as an editorial row: name and summary, with a small spec sheet.
 * Each row sits on a dark panel, so the ASCII art behind the list never runs
 * through the text.
 */
export default function ProjectRow({ project: p, number, parent }: Props) {
  const lead = p.summary ?? p.tagline;
  const subtitle = p.summary ? p.tagline : undefined;
  const status = statusGroup(p.status);

  return (
    <article className="group relative grid gap-x-10 gap-y-6 border-t border-line bg-ink/90 px-5 py-10 transition-colors hover:bg-ink-2 sm:px-6 sm:py-12 lg:grid-cols-[3.5rem_minmax(0,1fr)_17rem]">
      <span className="label pt-2">{String(number).padStart(2, "0")}</span>

      <div className="min-w-0">
        <div className="flex items-start gap-5">
          <h4
            dir="auto"
            className="min-w-0 flex-1 text-3xl font-semibold tracking-[-0.035em] wrap-anywhere sm:text-4xl"
          >
            <a
              href={projectHref(p.id)}
              className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
            >
              {p.name}
            </a>
          </h4>
          {p.image && (
            <DataImage src={p.image} className="size-11 shrink-0 rounded-lg object-contain sm:size-12" />
          )}
        </div>
        {subtitle && (
          <p dir="auto" className="mt-3 text-lg leading-snug text-fg/75 wrap-anywhere">
            {subtitle}
          </p>
        )}
        {lead && (
          <p dir="auto" className="mt-4 line-clamp-4 max-w-2xl leading-relaxed text-muted wrap-anywhere">
            {lead}
          </p>
        )}
        <span
          aria-hidden="true"
          className="mt-6 inline-flex items-center gap-2 text-sm text-fg/80 transition-colors group-hover:text-accent"
        >
          Read more <span className="transition-transform group-hover:translate-x-1">→</span>
        </span>
      </div>

      <dl className="grid min-w-0 grid-cols-[5rem_minmax(0,1fr)] content-start gap-x-4 gap-y-3 text-sm lg:pt-2">
        <dt className="label">Status</dt>
        <dd dir="auto" className="min-w-0 wrap-anywhere">
          {status.title}
          {p.statusNote && <span className="text-muted"> · {p.statusNote}</span>}
        </dd>
        {p.category && (
          <>
            <dt className="label">Type</dt>
            <dd dir="auto" className="min-w-0 wrap-anywhere">
              {p.category}
            </dd>
          </>
        )}
        {p.audience && (
          <>
            <dt className="label">For</dt>
            <dd dir="auto" className="min-w-0 text-muted wrap-anywhere">
              {p.audience}
            </dd>
          </>
        )}
        {parent && (
          <>
            <dt className="label">Part of</dt>
            <dd className="min-w-0">
              <a
                href={projectHref(parent.id)}
                dir="auto"
                className="relative z-10 underline decoration-line-strong underline-offset-4 wrap-anywhere hover:decoration-fg"
              >
                {parent.name}
              </a>
            </dd>
          </>
        )}
      </dl>

      {/* Visible focus ring for the stretched link. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 outline-offset-[-2px] outline-accent group-has-[h4_a:focus-visible]:outline-2"
      />
    </article>
  );
}
