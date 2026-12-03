"use client";

import type { ReactNode } from "react";
import type { Link, Project, Site } from "@/lib/types";
import { sortProjects, statusGroup } from "@/lib/status";
import { displaySize, formatDay, parseDate } from "@/lib/text";
import { projectHref } from "@/lib/useHashRoute";
import { CopyCommand, DataImage, DataLink, goToSection } from "./ui";

/**
 * One project, with every field the data has: identity and status, the
 * pitch, how to get it, a spec sheet, the numbers, the long description,
 * the features, all links, and the way to its parent, children and
 * neighbours. Empty fields simply don't appear.
 */

const KIND_LABEL: Record<string, string> = {
  site: "Website",
  docs: "Docs",
  github: "Source",
  download: "Download",
  paper: "Paper",
  video: "Video",
  community: "Community",
  social: "Social",
};

function hostOf(url: string): string {
  try {
    const u = new URL(url);
    return u.protocol === "mailto:" ? u.pathname : u.host.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** Tags without repeats (case-insensitive); the data may repeat them. */
function uniqueTags(tags?: string[]): string[] {
  if (!tags) return [];
  const seen = new Set<string>();
  return tags.filter((t) => {
    const k = t.toLocaleLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

const pad = (n: number) => String(n).padStart(2, "0");

export default function ProjectPage({ site, id }: { site: Site; id: string }) {
  const ordered = sortProjects(site.projects);
  const index = ordered.findIndex((p) => p.id === id);
  const p = ordered[index];
  if (!p) return <NotFound id={id} />;

  const byId = new Map(site.projects.map((x) => [x.id, x]));
  const parent = p.parent && p.parent !== p.id ? byId.get(p.parent) : undefined;
  const unknownParent = p.parent && !parent && p.parent !== p.id ? p.parent : undefined; // shown as text
  const children = ordered.filter((x) => x.parent === p.id && x.id !== p.id);
  const status = statusGroup(p.status);
  const updated = parseDate(p.updated);
  const tags = uniqueTags(p.tags);
  const heroLinks = (p.links ?? []).slice(0, 2);
  const prev = index > 0 ? ordered[index - 1] : undefined;
  const next = index < ordered.length - 1 ? ordered[index + 1] : undefined;

  return (
    <main id="main">
      <article>
        {/* ---------- Identity and pitch ---------- */}
        <header className="relative overflow-hidden border-b border-line">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10"
            style={{
              background:
                "radial-gradient(50% 60% at 85% 0%, rgb(122 82 238 / 0.18), transparent 70%), radial-gradient(40% 50% at 100% 40%, rgb(255 138 92 / 0.12), transparent 70%)",
            }}
          />
          <div className="mx-auto max-w-6xl px-5 pt-28 pb-16 sm:px-8 sm:pt-36 sm:pb-20">
            <a
              href="#/"
              onClick={(e) => {
                e.preventDefault();
                goToSection("projects");
              }}
              className="label transition-colors hover:text-fg"
            >
              ← All projects
            </a>

            <p className="label mt-10 flex flex-wrap items-center gap-x-3 gap-y-2">
              <span dir="ltr" className="normal-case">
                ~/{p.id}
              </span>
              <span aria-hidden="true">·</span>
              <span className="flex items-center gap-2 text-fg">
                <span aria-hidden="true" className={`size-2 rounded-full ${status.key === "released" ? "bg-accent" : "bg-faint"}`} />
                <span dir="auto" className="wrap-anywhere">
                  {status.title}
                </span>
              </span>
              {p.statusNote && (
                <span dir="auto" className="normal-case tracking-normal wrap-anywhere">
                  · {p.statusNote}
                </span>
              )}
              {p.featured && <span className="text-accent">· Featured</span>}
            </p>

            <div className="mt-6 flex items-start justify-between gap-8">
              <h1
                dir="auto"
                className={`min-w-0 font-semibold leading-[0.92] tracking-[-0.05em] wrap-anywhere ${displaySize(p.name, [
                  "text-[clamp(3.5rem,10vw,8rem)]",
                  "text-[clamp(2.75rem,7vw,5.5rem)]",
                  "text-[clamp(2rem,4.5vw,3.5rem)]",
                ])}`}
              >
                {p.name}
              </h1>
              {p.image && (
                <DataImage src={p.image} className="size-16 shrink-0 rounded-2xl object-contain sm:size-24 lg:size-28" />
              )}
            </div>
            {p.tagline && (
              <p dir="auto" className="mt-6 max-w-3xl text-2xl leading-snug tracking-[-0.015em] text-fg/80 wrap-anywhere sm:text-3xl">
                {p.tagline}
              </p>
            )}
            {p.summary && (
              <p dir="auto" className="mt-6 max-w-2xl text-lg leading-relaxed text-muted wrap-anywhere">
                {p.summary}
              </p>
            )}

            {(p.install || heroLinks.length > 0) && (
              <div className="mt-10 flex flex-col gap-4 lg:flex-row lg:items-center">
                {p.install && <CopyCommand command={p.install} className="w-full lg:max-w-xl" />}
                {heroLinks.length > 0 && (
                  <div className="flex flex-wrap items-center gap-3">
                    {heroLinks.map((l, i) => (
                      <DataLink
                        key={`${l.url}-${i}`}
                        link={l}
                        className={
                          i === 0
                            ? "inline-flex h-11 max-w-full items-center rounded-full bg-fg px-6 text-sm font-medium text-ink transition-colors hover:bg-white"
                            : "inline-flex h-11 max-w-full items-center rounded-full border border-line-strong px-6 text-sm transition-colors hover:border-fg"
                        }
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        {/* ---------- Description and spec sheet ---------- */}
        <section aria-label="Overview" className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
          <div className={`grid gap-14 ${p.description ? "lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]" : ""}`}>
            {p.description && (
              <div className="min-w-0">
                <h2 className="label">About</h2>
                <div className="mt-6 space-y-5">
                  {p.description.map((para, i) => (
                    <p
                      key={i}
                      dir="auto"
                      className={`wrap-anywhere ${i === 0 ? "text-xl leading-relaxed text-fg/90 sm:text-2xl sm:leading-snug" : "max-w-[68ch] text-lg leading-relaxed text-muted"}`}
                    >
                      {para}
                    </p>
                  ))}
                </div>
              </div>
            )}

            <aside aria-label="Details" className="min-w-0">
              <h2 className="label">Details</h2>
              <dl className="mt-6 grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-5 gap-y-4 border-t border-line pt-6 text-sm">
                <Spec term="Status">
                  {status.title}
                  {p.statusNote && <span className="text-muted"> · {p.statusNote}</span>}
                  {status.note && <span className="mt-1 block text-muted">{status.note}</span>}
                </Spec>
                {p.category && <Spec term="Type">{p.category}</Spec>}
                {p.audience && <Spec term="For">{p.audience}</Spec>}
                {p.license && <Spec term="License">{p.license}</Spec>}
                {p.updated && (
                  <Spec term="Updated">
                    {updated ? <time dateTime={p.updated}>{formatDay(updated)}</time> : p.updated}
                  </Spec>
                )}
                {(parent || unknownParent) && (
                  <Spec term="Part of">
                    {parent ? <ProjectLink project={parent} /> : <span className="text-muted">{unknownParent}</span>}
                  </Spec>
                )}
                {children.length > 0 && (
                  <Spec term="Includes">
                    <ul className="space-y-1.5">
                      {children.map((c) => (
                        <li key={c.id}>
                          <ProjectLink project={c} />
                        </li>
                      ))}
                    </ul>
                  </Spec>
                )}
                {tags.length > 0 && (
                  <Spec term="Tags">
                    <ul className="flex flex-wrap gap-1.5">
                      {tags.map((t) => (
                        <li key={t} dir="auto" className="max-w-full border border-line-strong px-2 py-0.5 font-mono text-xs text-muted wrap-anywhere">
                          {t}
                        </li>
                      ))}
                    </ul>
                  </Spec>
                )}
              </dl>
            </aside>
          </div>
        </section>

        {/* ---------- Numbers ---------- */}
        {p.highlights && (
          <section aria-labelledby="p-numbers" className="border-t border-line">
            <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
              <h2 id="p-numbers" className="label">
                In numbers
              </h2>
              <ul className="mt-10 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
                {p.highlights.map((h, i) => (
                  <li key={i} className="min-w-0 border-t border-line pt-6">
                    <p
                      dir="auto"
                      className={`font-semibold leading-none tracking-[-0.05em] tabular-nums wrap-anywhere ${displaySize(h.value, [
                        "text-[clamp(3rem,6vw,4.5rem)]",
                        "text-[clamp(2.25rem,4vw,3rem)]",
                        "text-2xl",
                      ])}`}
                    >
                      {h.value}
                    </p>
                    {h.label && (
                      <p dir="auto" className="mt-4 max-w-[30ch] text-sm leading-relaxed text-muted wrap-anywhere">
                        {h.label}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {/* ---------- Features ---------- */}
        {p.features && (
          <section aria-labelledby="p-features" className="border-t border-line">
            <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
              <h2 id="p-features" className="label">
                What it does
              </h2>
              <ol className="mt-10 grid gap-x-10 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
                {p.features.map((f, i) => (
                  <li key={i} className="min-w-0 border-t border-line pt-6">
                    <span className="font-mono text-xs text-accent">{pad(i + 1)}</span>
                    {f.title && (
                      <h3 dir="auto" className="mt-3 text-xl font-semibold tracking-[-0.02em] wrap-anywhere">
                        {f.title}
                      </h3>
                    )}
                    {f.text && (
                      <p dir="auto" className="mt-3 leading-relaxed text-muted wrap-anywhere">
                        {f.text}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            </div>
          </section>
        )}

        {/* ---------- Links ---------- */}
        {p.links && (
          <section aria-labelledby="p-links" className="border-t border-line">
            <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
              <h2 id="p-links" className="label">
                Links
              </h2>
              <ul className="mt-8 border-b border-line">
                {p.links.map((l, i) => (
                  <LinkRow key={`${l.url}-${i}`} link={l} />
                ))}
              </ul>
            </div>
          </section>
        )}

        {/* ---------- Neighbours ---------- */}
        {(prev || next) && (
          <nav aria-label="More projects" className="border-t border-line">
            <div className="mx-auto grid max-w-6xl sm:grid-cols-2">
              <div className="min-w-0 border-line sm:border-r">
                {prev && <Neighbour project={prev} label="← Previous" />}
              </div>
              <div className="min-w-0 border-t border-line sm:border-t-0 sm:text-right">
                {next && <Neighbour project={next} label="Next →" />}
              </div>
            </div>
          </nav>
        )}
      </article>
    </main>
  );
}

/* ---------- pieces ---------- */

function Spec({ term, children }: { term: string; children: ReactNode }) {
  return (
    <>
      <dt className="label pt-0.5">{term}</dt>
      <dd dir="auto" className="min-w-0 wrap-anywhere">
        {children}
      </dd>
    </>
  );
}

function ProjectLink({ project }: { project: Project }) {
  return (
    <a
      href={projectHref(project.id)}
      dir="auto"
      className="underline decoration-line-strong underline-offset-4 wrap-anywhere transition-colors hover:text-accent hover:decoration-accent"
    >
      {project.name}
    </a>
  );
}

function LinkRow({ link }: { link: Link }) {
  return (
    <li className="border-t border-line">
      <DataLink
        link={link}
        arrow={false}
        className="group grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-6 gap-y-1 py-5 sm:grid-cols-[8rem_minmax(0,1fr)_auto]"
      >
        <span className="label">{KIND_LABEL[link.kind] ?? "Link"}</span>
        <span dir="auto" className="col-span-2 text-lg font-medium wrap-anywhere transition-colors group-hover:text-accent sm:col-span-1">
          {link.label}
        </span>
        <span dir="ltr" className="col-start-1 font-mono text-xs text-faint wrap-anywhere sm:col-start-3">
          {hostOf(link.url)}
          {!link.url.startsWith("mailto:") && (
            <span aria-hidden="true" className="ml-2 inline-block transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
              ↗
            </span>
          )}
        </span>
      </DataLink>
    </li>
  );
}

function Neighbour({ project, label }: { project: Project; label: string }) {
  return (
    <a href={projectHref(project.id)} className="group block px-5 py-10 transition-colors hover:bg-ink-2 sm:px-8">
      <span className="label">{label}</span>
      <span dir="auto" className="mt-3 block text-2xl font-semibold tracking-[-0.03em] wrap-anywhere transition-colors group-hover:text-accent">
        {project.name}
      </span>
      <span dir="auto" className="mt-1 block text-sm text-muted wrap-anywhere">
        {statusGroup(project.status).title}
      </span>
    </a>
  );
}

function NotFound({ id }: { id: string }) {
  return (
    <main id="main" className="mx-auto max-w-6xl px-5 pt-36 pb-24 sm:px-8">
      <p className="label">Not found</p>
      <h1 className="mt-6 text-5xl font-semibold tracking-[-0.04em]">No such project.</h1>
      <p className="mt-4 text-muted">
        There is no project with the id <code dir="ltr" className="font-mono text-fg wrap-anywhere">{id}</code>.
      </p>
      <a
        href="#/"
        onClick={(e) => {
          e.preventDefault();
          goToSection("projects");
        }}
        className="mt-8 inline-flex h-11 items-center rounded-full bg-fg px-6 text-sm font-medium text-ink transition-colors hover:bg-white"
      >
        See all projects
      </a>
    </main>
  );
}
