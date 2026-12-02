"use client";

import { useRef, type ReactNode, type RefObject } from "react";
import type { Company, Link, Project, Site } from "@/lib/types";
import { groupProjects, statusGroup, type StatusGroup } from "@/lib/status";
import {
  displaySize,
  endsInWord,
  firstSentence,
  formatMonth,
  latestUpdate,
  pickHighlights,
} from "@/lib/text";
import { projectHref } from "@/lib/useHashRoute";
import HeroArt, { type Disc } from "./HeroArt";
import Story from "./Story";
import type { Splash } from "./FallingTags";
import DotWordmark from "./DotWordmark";
import ProjectRow from "./ProjectRow";
import { DataLink, scrollToId } from "./ui";

type Group = { group: StatusGroup; projects: Project[] };

export default function Home({ site }: { site: Site }) {
  const { company } = site;
  const groups = groupProjects(site.projects);
  const ordered = groups.flatMap((g) => g.projects);
  const primaryLink = company.links?.find((l) => l.kind === "github") ?? company.links?.[0];
  const hasAbout = Boolean(company.about || company.email);

  return (
    <>
      <Header name={company.name} primaryLink={primaryLink} hasAbout={hasAbout} />
      <main id="main">
        <HeroAndStory company={company} groups={groups} ordered={ordered} primaryLink={primaryLink} />
        <Numbers projects={ordered} />
        <Projects groups={groups} all={site.projects} />
        {hasAbout && <About company={company} />}
      </main>
      <Footer company={company} />
    </>
  );
}

/* ---------- header ---------- */

/** Floating pill navigation, centred at the top of the screen. */
function Header({ name, primaryLink, hasAbout }: { name: string; primaryLink?: Link; hasAbout: boolean }) {
  return (
    <header className="pointer-events-none fixed inset-x-0 top-3 z-40 flex justify-center px-3">
      <nav
        aria-label="Main"
        className="pointer-events-auto flex max-w-full items-center gap-1 rounded-full border border-line-strong bg-ink/75 p-1 pl-4 text-sm shadow-[0_8px_30px_rgb(0_0_0/0.4)] backdrop-blur-md"
      >
        <a href="#/" title={name} className="flex min-w-0 items-center gap-2 pr-2 font-medium">
          <BrandMark className="size-5 shrink-0" />
          <span dir="auto" className="max-w-[7rem] truncate sm:max-w-[14rem]">
            {name}
          </span>
        </a>
        <span aria-hidden="true" className="mx-1 h-4 w-px bg-line-strong" />
        <SectionLink id="projects" className="rounded-full px-3 py-1.5 text-muted">
          Projects
        </SectionLink>
        {hasAbout && (
          <SectionLink id="about" className="hidden rounded-full px-3 py-1.5 text-muted sm:inline">
            About
          </SectionLink>
        )}
        {primaryLink && (
          <DataLink
            link={primaryLink}
            className="ml-1 shrink-0 rounded-full bg-accent px-4 py-1.5 font-medium text-ink transition-colors hover:bg-[#ff9470]"
          />
        )}
      </nav>
    </header>
  );
}

/** The mark: a terracotta tile with a white stroke, drawn inline. */
function BrandMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="20 20 160 160" aria-hidden="true" className={className}>
      <rect x="20" y="20" width="160" height="160" rx="32" fill="#C0512D" />
      <line x1="58" y1="152" x2="142" y2="48" stroke="#fff" strokeWidth="22" strokeLinecap="round" />
    </svg>
  );
}

/** In-page link that scrolls without touching the hash route. */
function SectionLink({ id, className = "", children }: { id: string; className?: string; children: ReactNode }) {
  return (
    <a
      href="#/"
      onClick={(e) => {
        e.preventDefault();
        scrollToId(id);
      }}
      className={`transition-colors hover:text-fg ${className}`}
    >
      {children}
    </a>
  );
}

/* ---------- hero ---------- */

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/**
 * The hero and the scroll story share one bowl. Its canvas is pinned to the
 * viewport for as long as either is on screen; `track` tells it where to
 * draw: at the hero's square first, gliding to the story's stage square as
 * the story scrolls in, heating up as the story goes on.
 */
function HeroAndStory(props: { company: Company; groups: Group[]; ordered: Project[]; primaryLink?: Link }) {
  const heroDiscRef = useRef<HTMLDivElement>(null);
  const stageDiscRef = useRef<HTMLDivElement>(null);
  const storyRef = useRef<HTMLElement>(null);
  const splashRef = useRef<Splash | null>(null);

  const track = (): Disc | null => {
    const a = heroDiscRef.current?.getBoundingClientRect();
    if (!a || !a.width) return null;
    const from = { x: a.left + a.width / 2, y: a.top + a.height / 2, r: a.width / 2 };
    const b = stageDiscRef.current?.getBoundingClientRect();
    const story = storyRef.current?.getBoundingClientRect();
    if (!b || !b.width || !story) return { ...from, heat: 0 };
    const vh = window.innerHeight;
    const t = easeInOut(clamp01((vh - story.top) / vh));
    const s = clamp01(-story.top / Math.max(1, story.height - vh));
    const heat = clamp01((s - 0.15) / 0.65);
    const sp = splashRef.current;
    return {
      splash: sp ? { x: sp.x, y: sp.y, age: (performance.now() - sp.t) / 1000 } : undefined,
      x: lerp(from.x, b.left + b.width / 2, t),
      y: lerp(from.y, b.top + b.height / 2, t),
      r: lerp(from.r, b.width / 2, t),
      heat: heat * heat * (3 - 2 * heat),
    };
  };

  return (
    <div className="relative isolate">
      {/* A layer as tall as hero + story; the canvas sticks to the viewport inside it
          and is released exactly when the story ends. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="sticky top-0 h-[100svh]">
          <HeroArt track={track} fallback={heroDiscRef} />
        </div>
      </div>
      <Hero {...props} discRef={heroDiscRef} />
      <Story projects={props.ordered} groups={props.groups} storyRef={storyRef} stageDiscRef={stageDiscRef} splashRef={splashRef} />
    </div>
  );
}

function Hero({
  company,
  groups,
  ordered,
  primaryLink,
  discRef,
}: {
  company: Company;
  groups: Group[];
  ordered: Project[];
  primaryLink?: Link;
  discRef: RefObject<HTMLDivElement | null>;
}) {
  const latest = latestUpdate(ordered);
  const [first, second] = groups;
  const count = ordered.length;

  return (
    <section aria-labelledby="hero-title" className="relative border-b border-line">

      <div className="mx-auto grid max-w-6xl px-5 sm:px-8 lg:min-h-[calc(100svh-11rem)] lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-10">
        <div className="flex min-w-0 flex-col justify-center pt-28 sm:pt-32 lg:pt-28 lg:pb-16">
          <p className="label">
            {count} {count === 1 ? "project" : "projects"}
            {latest && <> · Updated {formatMonth(latest)}</>}
          </p>
          <h1
            id="hero-title"
            dir="auto"
            className={`mt-6 font-semibold leading-[0.9] tracking-[-0.055em] wrap-anywhere ${displaySize(company.name, [
              "text-[clamp(4.5rem,13vw,10rem)]",
              "text-[clamp(3.25rem,8vw,6.5rem)]",
              "text-[clamp(2.25rem,5vw,4rem)]",
            ])}`}
          >
            {company.name}
            {endsInWord(company.name) && <span className="text-accent">.</span>}
          </h1>
          {company.tagline && (
            <p
              dir="auto"
              className="mt-8 max-w-[34ch] text-2xl leading-[1.3] tracking-[-0.015em] text-fg/80 wrap-anywhere sm:text-[1.75rem]"
            >
              {company.tagline}
            </p>
          )}
          <div className="mt-10 flex flex-wrap items-center gap-x-7 gap-y-4">
            <SectionLink
              id="projects"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-fg px-6 text-sm font-medium text-ink hover:bg-white hover:text-ink"
            >
              Explore the projects <span aria-hidden="true">↓</span>
            </SectionLink>
            {primaryLink && (
              <DataLink
                link={primaryLink}
                className="text-sm text-fg/80 underline decoration-line-strong underline-offset-[6px] transition-colors hover:text-fg hover:decoration-fg"
              />
            )}
          </div>
        </div>

        {/* The bowl is drawn by HeroArt exactly where this square sits. */}
        <div className="flex items-center justify-center py-16 lg:py-14">
          <div ref={discRef} className="relative aspect-square w-[min(78vw,26rem)] lg:w-[min(100%,33rem,58svh)]">
            <div className="hero-callouts absolute inset-0">
              {first && <Callout corner="top" group={first} />}
              {second && <Callout corner="bottom" group={second} />}
            </div>
          </div>
        </div>
      </div>

      <Glance projects={ordered} />
    </section>
  );
}

/** A hairline callout from the bowl to a label, like a design annotation. */
function Callout({ corner, group }: { corner: "top" | "bottom"; group: Group }) {
  const top = corner === "top";
  const dot = top ? { x: 70, y: 30 } : { x: 30, y: 70 };
  const points = top ? "70,30 88,5 100,5" : "30,70 12,95 0,95";
  return (
    <>
      <svg
        aria-hidden="true"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 size-full overflow-visible"
      >
        <polyline
          points={points}
          fill="none"
          stroke="rgb(237 237 237 / 0.45)"
          strokeWidth="1"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <span
        aria-hidden="true"
        className="absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-fg shadow-[0_0_0_4px_rgb(237_237_237/0.15)]"
        style={{ left: `${dot.x}%`, top: `${dot.y}%` }}
      />
      <p
        dir="auto"
        className={`label absolute max-w-[60%] wrap-anywhere ${
          top ? "right-0 bottom-[95%] pb-2 text-right" : "left-0 top-[95%] pt-2"
        }`}
      >
        <span className="text-fg">{group.projects.length}</span> {group.group.title}
      </p>
    </>
  );
}

const GLANCE_LIMIT = 4;

/** The first few projects in one line each, at the foot of the first screen. */
function Glance({ projects }: { projects: Project[] }) {
  const shown = projects.slice(0, GLANCE_LIMIT);
  if (!shown.length) return null;
  const rest = projects.length - shown.length;
  return (
    // Solid backdrop: the bowl glides underneath this strip on its way to the story.
    <div className="relative bg-ink/85 backdrop-blur-md">
    <div className="mx-auto max-w-6xl px-5 pt-6 pb-10 sm:px-8 lg:pb-12">
      <div className="flex items-baseline justify-between gap-4 pb-5">
        <p className="label">Index</p>
        {rest > 0 && (
          <SectionLink id="projects" className="label hover:text-fg">
            All {projects.length} projects ↓
          </SectionLink>
        )}
      </div>
      <ol className="grid gap-x-8 gap-y-2 sm:grid-cols-2 lg:grid-cols-4">
        {shown.map((p, i) => {
          const line = p.summary ? firstSentence(p.summary) : p.tagline;
          return (
            <li key={p.id} className="min-w-0 border-t border-line">
              <a href={projectHref(p.id)} className="group flex h-full flex-col gap-2.5 pt-4 pb-4">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="label">{String(i + 1).padStart(2, "0")}</span>
                  <span dir="auto" className="label min-w-0 truncate">
                    {statusGroup(p.status).title}
                  </span>
                </span>
                <span
                  dir="auto"
                  className="text-lg font-medium tracking-[-0.015em] wrap-anywhere transition-colors group-hover:text-accent"
                >
                  {p.name}
                </span>
                {line && (
                  <span dir="auto" className="line-clamp-3 text-sm leading-relaxed text-muted wrap-anywhere">
                    {line}
                  </span>
                )}
              </a>
            </li>
          );
        })}
      </ol>
    </div>
    </div>
  );
}

/* ---------- numbers ---------- */

const NUMBERS_LIMIT = 4;

/** Key numbers from the projects' highlights, set large. */
function Numbers({ projects }: { projects: Project[] }) {
  const items = pickHighlights(projects, NUMBERS_LIMIT);
  if (!items.length) return null;
  return (
    <section aria-labelledby="numbers-title" className="border-b border-line">
      <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-28">
        <h2 id="numbers-title" className="label">
          In numbers
        </h2>
        <ul className="mt-10 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
          {items.map(({ highlight, project }, i) => (
            <li key={`${project.id}-${i}`} className="flex min-w-0 flex-col border-t border-line pt-6">
              <p
                dir="auto"
                className={`font-semibold leading-none tracking-[-0.05em] tabular-nums wrap-anywhere ${displaySize(
                  highlight.value,
                  ["text-[clamp(3.25rem,6vw,4.75rem)]", "text-[clamp(2.25rem,4vw,3.25rem)]", "text-2xl"],
                )}`}
              >
                {highlight.value}
              </p>
              {highlight.label && (
                <p dir="auto" className="mt-4 max-w-[28ch] text-sm leading-relaxed text-muted wrap-anywhere">
                  {highlight.label}
                </p>
              )}
              <a
                href={projectHref(project.id)}
                dir="auto"
                className="label mt-auto pt-6 wrap-anywhere transition-colors hover:text-fg"
              >
                {project.name} →
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ---------- projects ---------- */

function Projects({ groups, all }: { groups: Group[]; all: Project[] }) {
  const byId = new Map(all.map((p) => [p.id, p]));
  let number = 0;
  return (
    <section id="projects" aria-labelledby="projects-title" className="scroll-mt-20">
      <div className="mx-auto max-w-6xl px-5 pt-20 pb-8 sm:px-8 sm:pt-28">
        <div className="flex items-baseline justify-between gap-6">
          <p className="label">Projects</p>
          <p className="label">{all.length} total</p>
        </div>
        <h2
          id="projects-title"
          className="mt-8 max-w-[14ch] text-5xl font-semibold leading-[0.95] tracking-[-0.045em] sm:text-7xl"
        >
          What each project does.
        </h2>

        {groups.length > 0 ? (
          <div className="mt-16 space-y-20 sm:mt-24 sm:space-y-28">
            {groups.map(({ group, projects }) => (
              <section key={group.key} aria-labelledby={`group-${group.key}`}>
                <header className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2 pb-6">
                  <h3
                    id={`group-${group.key}`}
                    dir="auto"
                    className="flex min-w-0 items-center gap-3 text-2xl font-semibold tracking-[-0.025em] wrap-anywhere sm:text-3xl"
                  >
                    {group.key === "released" && (
                      <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-accent" />
                    )}
                    {group.title}
                  </h3>
                  <p className="flex items-baseline gap-4 text-sm text-muted">
                    {group.note}
                    <span className="label">
                      {projects.length} {projects.length === 1 ? "project" : "projects"}
                    </span>
                  </p>
                </header>
                <div className="border-b border-line">
                  {projects.map((p) => (
                    <ProjectRow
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
  );
}

/* ---------- about ---------- */

function About({ company }: { company: Company }) {
  const [lead, ...rest] = company.about ?? [];
  return (
    <section id="about" aria-labelledby="about-title" className="scroll-mt-20">
      <div className="mx-auto max-w-6xl px-5 py-24 sm:px-8 sm:py-32">
        <div className="flex items-baseline justify-between gap-6 border-t border-line pt-5">
          <p className="label">About</p>
        </div>
        <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <h2 id="about-title" dir="auto" className="text-4xl font-semibold tracking-[-0.04em] wrap-anywhere sm:text-5xl">
            {company.name}
          </h2>
          <div className="min-w-0 space-y-6">
            {lead && (
              <p dir="auto" className="text-2xl leading-[1.3] tracking-[-0.02em] wrap-anywhere sm:text-3xl">
                {lead}
              </p>
            )}
            {rest.map((para, i) => (
              <p key={i} dir="auto" className="max-w-2xl text-lg leading-relaxed text-muted wrap-anywhere">
                {para}
              </p>
            ))}
            {company.email && (
              <p className="pt-4">
                <EmailLink
                  company={company}
                  className="text-lg underline decoration-line-strong underline-offset-[6px] wrap-anywhere transition-colors hover:decoration-fg"
                />
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- footer ---------- */

/**
 * Footer, after the current trysoup.dev: the company name as a dot matrix on
 * a faint grid with a warm glow, then a compact row of who/what/links and a
 * back-to-top button. Everything comes from the data.
 */
function Footer({ company }: { company: Company }) {
  const about = company.about ?? [];
  const madeBy = about.length > 1 ? about[about.length - 1] : undefined; // e.g. "made by … corporation"
  const year = new Date().getFullYear();
  return (
    <footer className="footer-grid relative overflow-hidden border-t border-line">
      <div className="mx-auto max-w-7xl px-5 pt-16 pb-6 sm:px-8 sm:pt-24">
        <DotWordmark text={company.name} />
      </div>
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="flex flex-col gap-10 border-t border-line py-10 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex min-w-0 gap-4">
            <BrandMark className="size-10 shrink-0" />
            <div className="min-w-0 space-y-2 text-[0.95rem] leading-relaxed text-muted">
              {company.tagline && (
                <p dir="auto" className="text-fg/85 wrap-anywhere">
                  {company.tagline}
                </p>
              )}
              {madeBy && (
                <p dir="auto" className="max-w-2xl wrap-anywhere">
                  {madeBy}
                </p>
              )}
              <p dir="auto" className="wrap-anywhere">
                © {year} {company.name}
              </p>
              {(company.links || company.email) && (
                <ul className="flex flex-wrap gap-x-5 gap-y-2 pt-2 font-mono text-[0.8125rem]">
                  {company.links?.map((l, i) => (
                    <li key={`${l.url}-${i}`}>
                      <DataLink
                        link={l}
                        className="text-muted underline decoration-line-strong underline-offset-4 transition-colors hover:text-fg hover:decoration-fg"
                      />
                    </li>
                  ))}
                  {company.email && (
                    <li>
                      <EmailLink
                        company={company}
                        className="text-muted underline decoration-line-strong underline-offset-4 wrap-anywhere transition-colors hover:text-fg hover:decoration-fg"
                      />
                    </li>
                  )}
                </ul>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0 })}
            aria-label="Back to top"
            className="grid size-14 shrink-0 place-items-center border border-line-strong text-lg text-fg transition-colors hover:border-fg hover:bg-ink-2"
          >
            <span aria-hidden="true">↑</span>
          </button>
        </div>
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
  return <DataLink link={{ kind: "email", label: company.email, url: company.emailUrl }} className={className} />;
}
