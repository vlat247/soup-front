import type { Project } from "@/lib/types";
import { projectHref } from "@/lib/useHashRoute";
import { DataImage } from "./ui";

interface Props {
  project: Project;
  number: number; // position on the page, 1-based
  parent?: Project; // resolved parent, only if it exists in the data
}

export default function ProjectCard({ project: p, number, parent }: Props) {
  const lead = p.summary ?? p.tagline;
  const showTagline = p.summary && p.tagline;

  return (
    <article
      className={`group relative flex min-w-0 flex-col gap-4 border border-line bg-ink-2/60 p-5 transition-colors hover:border-line-strong sm:p-6 ${
        p.featured ? "md:col-span-2" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-4 font-mono text-xs text-faint">
        <span dir="auto" className="min-w-0 uppercase tracking-wider wrap-anywhere">
          {String(number).padStart(2, "0")}
          {p.category && <> · {p.category}</>}
        </span>
        {p.statusNote && (
          <span dir="auto" className="min-w-0 max-w-[50%] text-right wrap-anywhere">
            {p.statusNote}
          </span>
        )}
      </div>

      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <h4
            dir="auto"
            className={`font-semibold tracking-tight wrap-anywhere ${
              p.featured ? "text-3xl sm:text-4xl" : "text-2xl sm:text-3xl"
            }`}
          >
            <a
              href={projectHref(p.id)}
              className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
            >
              {p.name}
            </a>
          </h4>
          {showTagline && (
            <p dir="auto" className="mt-2 font-mono text-sm text-coral wrap-anywhere">
              {p.tagline}
            </p>
          )}
        </div>
        {p.image && (
          <DataImage src={p.image} className="size-12 shrink-0 rounded-md object-contain sm:size-14" />
        )}
      </div>

      {lead && (
        <p
          dir="auto"
          className={`line-clamp-5 leading-relaxed text-fg/85 wrap-anywhere ${
            p.featured ? "max-w-2xl text-lg" : "text-base"
          }`}
        >
          {lead}
        </p>
      )}

      {p.audience && (
        <p dir="auto" className="text-sm leading-relaxed text-muted wrap-anywhere">
          <span className="mr-2 font-mono text-xs uppercase tracking-wider text-faint">For</span>
          {p.audience}
        </p>
      )}

      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 font-mono text-xs">
        {parent ? (
          <span dir="auto" className="min-w-0 text-muted wrap-anywhere">
            Part of <span className="text-fg">{parent.name}</span>
          </span>
        ) : (
          <span />
        )}
        <span aria-hidden="true" className="text-fg transition-transform group-hover:translate-x-1">
          Read more →
        </span>
      </div>

      {/* Visible focus ring for the stretched link. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 outline-offset-2 outline-coral group-has-[a:focus-visible]:outline-2"
      />
    </article>
  );
}
