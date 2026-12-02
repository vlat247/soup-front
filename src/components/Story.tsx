"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode, type RefObject } from "react";
import type { Feature, Project } from "@/lib/types";
import type { StatusGroup } from "@/lib/status";
import { displaySize, firstSentence } from "@/lib/text";
import { applyFalling, measureTags, splashFor, type Splash, type TagLayout } from "./FallingTags";
import { scrollToId } from "./ui";

/**
 * Scroll story under the hero. The bowl glides from the hero to the centre
 * of a pinned stage, then:
 *   01 ingredients — each project's tag hops and falls into the bowl, which
 *      splashes as it lands;
 *   02 how it works — the featured project's features light up as steps;
 *   03 served — what can be used today, by status.
 * Everything comes from the data, so the story works for any company.
 *
 * Only the phase and step indexes are React state; the tags are posed
 * directly from the scroll position. Under prefers-reduced-motion the
 * story is a static three-column section instead.
 */

type Group = { group: StatusGroup; projects: Project[] };

const MAX_TAGS = 8;
const MOBILE_TAGS = 4;
const MAX_STEPS = 4;

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

const reducedQuery = "(prefers-reduced-motion: reduce)";
function useReducedMotion() {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(reducedQuery);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(reducedQuery).matches,
    () => false,
  );
}

interface Props {
  projects: Project[]; // in display order
  groups: Group[];
  storyRef: RefObject<HTMLElement | null>;
  stageDiscRef: RefObject<HTMLDivElement | null>;
  splashRef: RefObject<Splash | null>;
}

export default function Story({ projects, groups, storyRef, stageDiscRef, splashRef }: Props) {
  const reduce = useReducedMotion();
  const featured = projects.find((p) => p.features && p.features.length > 1) ?? projects.find((p) => p.features);
  const steps = featured?.features?.slice(0, MAX_STEPS) ?? [];
  const hasSteps = steps.length > 0;
  // Where each phase ends, as a share of the story's scroll. The tags fall
  // across the whole first phase, so no stretch of scrolling is empty.
  const p1 = hasSteps ? 0.42 : 0.6;
  const p2 = hasSteps ? 0.8 : p1;

  const stageRef = useRef<HTMLDivElement>(null);
  const areaRef = useRef<HTMLDivElement>(null);
  const layoutRef = useRef<TagLayout | null>(null);
  const dropsRef = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState(0);
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (reduce) {
      document.documentElement.style.removeProperty("--story-t");
      return;
    }
    let raf = 0;
    let prevS = 0;

    const measure = () => {
      const area = areaRef.current;
      const disc = stageDiscRef.current;
      if (!area || !disc) return;
      // Measure tags at rest.
      area.querySelectorAll<HTMLElement>("[data-tag]").forEach((el) => (el.style.transform = "none"));
      layoutRef.current = measureTags(area, disc);
    };

    const update = () => {
      raf = 0;
      const story = storyRef.current;
      if (!story) return;
      const vh = window.innerHeight;
      const r = story.getBoundingClientRect();
      const s = clamp01(-r.top / Math.max(1, r.height - vh));
      document.documentElement.style.setProperty("--story-t", clamp01((vh - r.top) / vh).toFixed(3));
      setPhase(s < p1 ? 0 : s < p2 ? 1 : 2);
      if (hasSteps) {
        setStep(Math.min(steps.length - 1, Math.max(0, Math.floor((s - p1) / ((p2 - p1) / steps.length)))));
      }
      const L = layoutRef.current;
      if (L) {
        for (const k of applyFalling(s, prevS, 0, p1 - 0.02, L)) splashRef.current = splashFor(k, L, dropsRef);
      }
      prevS = s;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    const onResize = () => {
      measure();
      onScroll();
    };

    measure();
    update();
    const ro = new ResizeObserver(onResize);
    if (areaRef.current) ro.observe(areaRef.current);
    document.fonts?.ready.then(onResize);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
    };
  }, [reduce, storyRef, stageDiscRef, splashRef, p1, p2, hasSteps, steps.length, projects]);

  if (reduce) return <StaticStory projects={projects} groups={groups} featured={featured} steps={steps} />;

  const tags = projects.slice(0, MAX_TAGS);
  const more = projects.length - tags.length;

  return (
    <section ref={storyRef} aria-label="How it comes together" className="relative h-[320svh] border-b border-line">
      <div ref={stageRef} className="sticky top-0 h-[100svh] overflow-hidden">
        <div className="mx-auto grid h-full max-w-6xl grid-rows-[auto_minmax(0,1fr)] gap-6 px-5 pt-24 pb-8 sm:px-8 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:grid-rows-1 lg:items-center lg:gap-10 lg:py-16">
          {/* Text: one panel per phase, stacked in the same cell. */}
          <div className="grid min-w-0 [&>*]:col-start-1 [&>*]:row-start-1">
            <Panel active={phase === 0}>
              <p className="label">01 / Ingredients</p>
              <h2 className="mt-4 text-4xl font-semibold leading-[0.95] tracking-[-0.045em] sm:text-6xl">Everything goes in.</h2>
              <p className="mt-5 max-w-[30ch] text-lg leading-snug text-muted">
                {projects.length} {projects.length === 1 ? "project" : "projects"}, each with its own job.
              </p>
            </Panel>

            {hasSteps && featured && (
              <Panel active={phase === 1}>
                <p className="label">02 / How it works</p>
                <h2
                  dir="auto"
                  className={`mt-4 font-semibold leading-[0.95] tracking-[-0.045em] wrap-anywhere ${displaySize(featured.name, [
                    "text-4xl sm:text-6xl",
                    "text-3xl sm:text-5xl",
                    "text-2xl sm:text-3xl",
                  ])}`}
                >
                  How {featured.name} works.
                </h2>
                <ol className="mt-6 space-y-4">
                  {steps.map((f, i) => (
                    <StepItem key={i} index={i} feature={f} active={i === step} done={i < step} />
                  ))}
                </ol>
              </Panel>
            )}

            <Panel active={phase === 2}>
              <p className="label">{hasSteps ? "03" : "02"} / Served</p>
              <h2 className="mt-4 text-4xl font-semibold leading-[0.95] tracking-[-0.045em] sm:text-6xl">What you can use today.</h2>
              <ServedList groups={groups} />
              <button
                type="button"
                onClick={() => scrollToId("projects")}
                className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-fg px-6 text-sm font-medium text-ink transition-colors hover:bg-white sm:mt-8"
              >
                See every project <span aria-hidden="true">↓</span>
              </button>
            </Panel>
          </div>

          {/* Stage: ingredient tags waiting above the bowl, and the bowl's place.
              On phones it is pinned to the bottom of the stage, below the text. */}
          <div
            ref={areaRef}
            className="relative flex min-h-0 flex-col items-center justify-center max-lg:absolute max-lg:inset-x-5 max-lg:bottom-[5svh] sm:max-lg:inset-x-8 lg:h-full"
          >
            <ul aria-hidden="true" className={`flex max-w-xl flex-wrap justify-center gap-2.5 ${phase > 0 ? "invisible" : ""}`}>
              {tags.map((p, i) => (
                <IngredientTag key={p.id} project={p} className={i >= MOBILE_TAGS ? "max-sm:hidden" : ""} />
              ))}
              {projects.length > MOBILE_TAGS && <MoreTag count={projects.length - MOBILE_TAGS} className="sm:hidden" />}
              {more > 0 && <MoreTag count={more} className="max-sm:hidden" />}
            </ul>

            {/* HeroArt draws the bowl exactly where this square sits. */}
            <div className="flex w-full justify-center pt-[6svh] lg:pt-[10svh]">
              <div ref={stageDiscRef} className="relative aspect-square w-[min(62vw,30svh)] lg:w-[min(100%,28rem,48svh)]">
                {hasSteps && (
                  <StepCallout visible={phase === 1} label={`${String(step + 1).padStart(2, "0")} · ${steps[step]?.title ?? ""}`} />
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Pixel droplets from the splashes. */}
        <div ref={dropsRef} aria-hidden="true" className="pointer-events-none absolute inset-0 z-10" />
      </div>
    </section>
  );
}

/* ---------- pieces ---------- */

/** A project as an ingredient tag: status pixel, name, path; corner brackets light up when held. */
function IngredientTag({ project: p, className }: { project: Project; className: string }) {
  return (
    <li
      data-tag
      data-label={`~/${p.id}`}
      title={p.name}
      className={`story-tag min-w-0 max-w-[11rem] px-3 py-2 will-change-transform sm:max-w-[13rem] ${className}`}
    >
      <span className="flex items-center gap-2">
        <span aria-hidden="true" className={`size-1.5 shrink-0 ${p.status === "released" ? "bg-accent" : "bg-faint"}`} />
        <span dir="auto" className="min-w-0 truncate text-sm font-medium">
          {p.name}
        </span>
      </span>
      <span dir="ltr" className="mt-0.5 block truncate font-mono text-[10px] text-faint">
        ~/{p.id}
      </span>
    </li>
  );
}

function MoreTag({ count, className }: { count: number; className: string }) {
  return (
    <li data-tag data-label={`+${count} more`} className={`story-tag px-3 py-2 font-mono text-xs text-muted will-change-transform ${className}`}>
      +{count} more
      <span className="mt-0.5 block text-[10px] text-faint">in the list below</span>
    </li>
  );
}

function Panel({ active, children }: { active: boolean; children: ReactNode }) {
  return (
    <div
      className={`min-w-0 transition-[opacity,translate,visibility] duration-500 ${
        active ? "visible translate-y-0 opacity-100" : "invisible translate-y-3 opacity-0"
      }`}
    >
      {children}
    </div>
  );
}

function StepItem({ index, feature, active, done }: { index: number; feature: Feature; active: boolean; done: boolean }) {
  return (
    <li
      className={`grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-3 transition-opacity duration-300 ${
        active ? "opacity-100" : done ? "opacity-45 max-lg:hidden" : "opacity-30 max-lg:hidden"
      }`}
    >
      <span className={`pt-0.5 font-mono text-xs ${active ? "text-accent" : "text-faint"}`}>
        {String(index + 1).padStart(2, "0")}
      </span>
      <span className="min-w-0">
        {feature.title && (
          <span dir="auto" className="block text-lg font-medium tracking-[-0.01em] wrap-anywhere">
            {feature.title}
          </span>
        )}
        {feature.text && (
          <span dir="auto" className="mt-1 line-clamp-2 block text-sm leading-relaxed text-muted wrap-anywhere">
            {firstSentence(feature.text)}
          </span>
        )}
      </span>
    </li>
  );
}

/** Hairline callout on the bowl naming the current step. */
function StepCallout({ visible, label }: { visible: boolean; label: string }) {
  return (
    <div aria-hidden="true" className={`absolute inset-0 transition-opacity duration-300 ${visible ? "opacity-100" : "opacity-0"}`}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 size-full overflow-visible">
        <polyline points="66,32 86,4 100,4" fill="none" stroke="rgb(237 237 237 / 0.5)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      </svg>
      <span
        className="absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent shadow-[0_0_0_4px_rgb(255_122_80/0.2)]"
        style={{ left: "66%", top: "32%" }}
      />
      <p dir="auto" className="label absolute right-0 bottom-[96%] max-w-[70%] pb-2 text-right text-fg wrap-anywhere">
        {label}
      </p>
    </div>
  );
}

function ServedList({ groups }: { groups: Group[] }) {
  return (
    <ul className="mt-5 space-y-2.5 sm:mt-7 sm:space-y-4">
      {groups.map(({ group, projects }) => (
        <li key={group.key} className="flex items-baseline gap-4">
          <span className="w-10 shrink-0 text-right text-2xl font-semibold tracking-[-0.04em] tabular-nums sm:w-12 sm:text-3xl">
            {projects.length}
          </span>
          <span className="min-w-0">
            <span dir="auto" className="flex items-center gap-2 text-lg font-medium wrap-anywhere">
              {group.key === "released" && <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-accent" />}
              {group.title}
            </span>
            {group.note && <span className="block text-sm text-muted max-sm:hidden">{group.note}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Reduced motion: the same three parts, side by side, without movement. */
function StaticStory({
  projects,
  groups,
  featured,
  steps,
}: {
  projects: Project[];
  groups: Group[];
  featured?: Project;
  steps: Feature[];
}) {
  return (
    <section aria-label="How it comes together" className="border-b border-line">
      <div className="mx-auto grid max-w-6xl gap-14 px-5 py-24 sm:px-8 lg:grid-cols-3">
        <div className="min-w-0">
          <p className="label">01 / Ingredients</p>
          <h2 className="mt-4 text-4xl font-semibold leading-[0.95] tracking-[-0.045em]">Everything goes in.</h2>
          <p className="mt-5 text-lg leading-snug text-muted">
            {projects.length} {projects.length === 1 ? "project" : "projects"}, each with its own job.
          </p>
        </div>
        {featured && steps.length > 0 && (
          <div className="min-w-0">
            <p className="label">02 / How it works</p>
            <h2 dir="auto" className="mt-4 text-4xl font-semibold leading-[0.95] tracking-[-0.045em] wrap-anywhere">
              How {featured.name} works.
            </h2>
            <ol className="mt-6 space-y-4">
              {steps.map((f, i) => (
                <StepItem key={i} index={i} feature={f} active done={false} />
              ))}
            </ol>
          </div>
        )}
        <div className="min-w-0">
          <p className="label">{featured && steps.length > 0 ? "03" : "02"} / Served</p>
          <h2 className="mt-4 text-4xl font-semibold leading-[0.95] tracking-[-0.045em]">What you can use today.</h2>
          <ServedList groups={groups} />
        </div>
      </div>
    </section>
  );
}
