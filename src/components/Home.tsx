"use client";

import type { Company, Site } from "@/lib/types";
import { groupProjects, sortProjects } from "@/lib/status";
import { projectHref } from "@/lib/useHashRoute";
import AsciiField from "./AsciiField";
import ProjectCard from "./ProjectCard";
import { DataLink, Eyebrow, scrollToId } from "./ui";

export default function Home({ site }: { site: Site }) {
  const { company } = site;
  const groups = groupProjects(site.projects);
  const byId = new Map(site.projects.map((p) => [p.id, p]));
  const primaryLink = company.links?.find((l) => l.kind === "github") ?? company.links?.[0];
  let number = 0;

  return (
    <>
      <Header name={company.name} hasAbout={Boolean(company.about || company.email)} />

      <main id="main">
        {/* ---------- Hero ---------- */}
        <section className="relative isolate overflow-hidden border-b border-line">
          <div className="absolute inset-0 -z-10">
            <AsciiField />
          </div>
          <div className="absolute inset-0 -z-10 bg-gradient-to-b from-ink/85 via-ink/70 to-ink/10 md:bg-gradient-to-r md:from-ink md:from-0% md:via-ink/60 md:via-35% md:to-transparent md:to-60%" />

          <div className="mx-auto flex min-h-[calc(100svh-4rem)] max-w-6xl flex-col justify-start px-5 pt-20 pb-[45svh] sm:px-8 md:justify-center md:py-20">
            <Eyebrow>
              [ {site.projects.length} {site.projects.length === 1 ? "project" : "projects"} ]
            </Eyebrow>
            <h1
              dir="auto"
              className="mt-6 max-w-3xl text-6xl font-semibold tracking-tighter wrap-anywhere sm:text-7xl lg:text-8xl"
            >
              {company.name}
            </h1>
            {company.tagline && (
              <p
                dir="auto"
                className="mt-6 max-w-xl text-xl leading-snug text-fg/90 wrap-anywhere sm:text-2xl lg:text-3xl"
              >
                {company.tagline}
              </p>
            )}

            <div className="mt-10 flex flex-wrap gap-3">
              <a
                href="#/"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToId("projects");
                }}
                className="inline-flex items-center gap-2 bg-fg px-5 py-3 font-mono text-sm text-ink transition-colors hover:bg-coral"
              >
                See the projects <span aria-hidden="true">↓</span>
              </a>
              {primaryLink && (
                <DataLink
                  link={primaryLink}
                  className="inline-flex items-center border border-line-strong bg-ink/60 px-5 py-3 font-mono text-sm backdrop-blur transition-colors hover:border-fg"
                />
              )}
            </div>
          </div>
        </section>

        {/* ---------- Projects, grouped by status ---------- */}
        <section id="projects" className="scroll-mt-16 border-b border-line">
          <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-28">
            <Eyebrow>01 — Projects</Eyebrow>
            <h2 className="mt-4 text-4xl font-semibold tracking-tight sm:text-5xl">What we make</h2>

            {groups.length > 0 ? (
              <div className="mt-14 space-y-16">
                {groups.map(({ group, projects }) => (
                  <section
                    key={group.key}
                    aria-labelledby={`group-${group.key}`}
                    className="grid gap-6 border-t border-line pt-6 lg:grid-cols-[14rem_1fr] lg:gap-10"
                  >
                    <header className="min-w-0 lg:sticky lg:top-24 lg:self-start">
                      <h3
                        id={`group-${group.key}`}
                        dir="auto"
                        className="text-xl font-semibold tracking-tight wrap-anywhere"
                      >
                        {group.title}
                        <span className="ml-2 font-mono text-sm font-normal text-faint">
                          {projects.length}
                        </span>
                      </h3>
                      {group.note && <p className="mt-1 text-sm text-muted">{group.note}</p>}
                    </header>

                    <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2">
                      {projects.map((p) => (
                        <ProjectCard
                          key={p.id}
                          project={p}
                          number={++number}
                          parent={p.parent && p.parent !== p.id ? byId.get(p.parent) : undefined}
                        />
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            ) : (
              <p className="mt-12 text-muted">No projects yet.</p>
            )}
          </div>
        </section>

        {/* ---------- About ---------- */}
        {(company.about || company.email) && (
          <section id="about" className="scroll-mt-16 border-b border-line">
            <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 sm:px-8 sm:py-28 md:grid-cols-[1fr_2fr]">
              <div>
                <Eyebrow>02 — About</Eyebrow>
                <h2 dir="auto" className="mt-4 text-4xl font-semibold tracking-tight wrap-anywhere">
                  {company.name}
                </h2>
              </div>
              <div className="min-w-0 space-y-6 text-lg leading-relaxed text-fg/85">
                {company.about?.map((para, i) => (
                  <p key={i} dir="auto" className="wrap-anywhere">
                    {para}
                  </p>
                ))}
                {company.email && (
                  <p className="pt-2 font-mono text-base">
                    <span className="mr-3 text-xs uppercase tracking-wider text-faint">Contact</span>
                    <EmailLink
                      company={company}
                      className="text-coral underline decoration-coral/40 underline-offset-4 wrap-anywhere hover:decoration-coral"
                    />
                  </p>
                )}
              </div>
            </div>
          </section>
        )}
      </main>

      <Footer site={site} />
    </>
  );
}

/* ---------- pieces ---------- */

function Header({ name, hasAbout }: { name: string; hasAbout: boolean }) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-ink/80 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
        <a
          href="#/"
          dir="auto"
          className="min-w-0 truncate font-mono text-sm font-medium tracking-wider"
          title={name}
        >
          <span aria-hidden="true" className="mr-2 text-coral">
            ■
          </span>
          {name}
        </a>
        <nav
          aria-label="Sections"
          className="flex shrink-0 gap-5 font-mono text-xs uppercase tracking-wider text-muted"
        >
          <a
            href="#/"
            onClick={(e) => {
              e.preventDefault();
              scrollToId("projects");
            }}
            className="hover:text-fg"
          >
            Projects
          </a>
          {hasAbout && (
            <a
              href="#/"
              onClick={(e) => {
                e.preventDefault();
                scrollToId("about");
              }}
              className="hover:text-fg"
            >
              About
            </a>
          )}
        </nav>
      </div>
    </header>
  );
}

function Footer({ site }: { site: Site }) {
  const { company, projects } = site;
  return (
    <footer className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
      <div className="grid gap-12 md:grid-cols-[2fr_1fr_1fr]">
        <div className="min-w-0">
          <p dir="auto" className="text-3xl font-semibold tracking-tight wrap-anywhere">
            {company.name}
          </p>
          {company.tagline && (
            <p dir="auto" className="mt-3 max-w-md text-sm text-muted wrap-anywhere">
              {company.tagline}
            </p>
          )}
        </div>

        {projects.length > 0 && (
          <div className="min-w-0">
            <Eyebrow>Projects</Eyebrow>
            <ul className="mt-4 space-y-2 text-sm">
              {sortProjects(projects).map((p) => (
                <li key={p.id}>
                  <a href={projectHref(p.id)} dir="auto" className="text-muted wrap-anywhere hover:text-fg">
                    {p.name}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}

        {(company.links || company.email) && (
          <div className="min-w-0">
            <Eyebrow>Elsewhere</Eyebrow>
            <ul className="mt-4 space-y-2 text-sm">
              {company.links?.map((l, i) => (
                <li key={`${l.url}-${i}`}>
                  <DataLink link={l} className="text-muted hover:text-fg" />
                </li>
              ))}
              {company.email && (
                <li>
                  <EmailLink company={company} className="text-muted wrap-anywhere hover:text-fg" />
                </li>
              )}
            </ul>
          </div>
        )}
      </div>
    </footer>
  );
}

/** The contact address: a mailto link when valid, otherwise plain text. */
function EmailLink({ company, className }: { company: Company; className?: string }) {
  if (!company.email) return null;
  if (!company.emailUrl)
    return (
      <span dir="auto" className={className}>
        {company.email}
      </span>
    );
  return (
    <DataLink link={{ kind: "email", label: company.email, url: company.emailUrl }} className={className} />
  );
}
