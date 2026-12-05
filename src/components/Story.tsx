"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode, type RefObject } from "react";
import type { Feature, Project } from "@/lib/types";
import type { StatusGroup } from "@/lib/status";
import { displaySize, firstSentence } from "@/lib/text";
import { FLIGHT_LIMIT, FlightLayer, Slots, collectFlight, splashFor, updateFlight, type Flight, type Splash } from "./IngredientFlight";
import { scrollToId } from "./ui";

/**
 * Scroll story under the hero. The bowl glides from the hero to the centre
 * of a pinned stage, then:
 *   01 ingredients — the hero's index items turn into cards, land above the
 *      bowl, then hop and fall in, and the broth splashes;
 *   02 how it works — the featured project's promise (its tagline), then
 *      its features light up as steps;
 *   03 served — what can be used today, by status.
 * Everything comes from the data, so the story works for any company.
 *
 * Only the phase and step indexes are React state; the tags are posed
 * directly from the scroll position. Under prefers-reduced-motion the
 * story is a static three-column section instead.
 */

type Group = { group: StatusGroup; projects: Project[] };

const MAX_STEPS = 5;
const FALL_FROM = 0.04; // cards rest above the bowl for a moment before the first falls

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
  const overlayRef = useRef<HTMLDivElement>(null);
  const dropsRef = useRef<HTMLDivElement>(null);
  const flightRef = useRef<Flight | null>(null);
  const [phase, setPhase] = useState(0);
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (reduce) {
      document.documentElement.style.removeProperty("--story-t");
      document.documentElement.removeAttribute("data-flight");
      return;
    }
    let raf = 0;
    let prevS = 0;

    const measure = () => {
      const overlay = overlayRef.current;
      const stage = stageRef.current;
      const disc = stageDiscRef.current;
      if (overlay && stage && disc) flightRef.current = collectFlight(overlay, stage, disc);
    };

    const update = () => {
      raf = 0;
      const story = storyRef.current;
      if (!story) return;
      const vh = window.innerHeight;
      const r = story.getBoundingClientRect();
      const s = clamp01(-r.top / Math.max(1, r.height - vh));
      const t = clamp01((vh - r.top) / vh);
      document.documentElement.style.setProperty("--story-t", t.toFixed(3));
      setPhase(s < p1 ? 0 : s < p2 ? 1 : 2);
      if (hasSteps) {
        setStep(Math.min(steps.length - 1, Math.max(0, Math.floor((s - p1) / ((p2 - p1) / steps.length)))));
      }
      const F = flightRef.current;
      if (F && overlayRef.current) {
        for (const k of updateFlight(F, overlayRef.current, t, s, prevS, FALL_FROM, p1 - 0.02)) splashRef.current = splashFor(k, F, dropsRef);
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
      document.documentElement.removeAttribute("data-flight");
    };
  }, [reduce, storyRef, stageDiscRef, splashRef, p1, p2, hasSteps, steps.length, projects]);

  if (reduce) return <StaticStory projects={projects} groups={groups} featured={featured} steps={steps} />;

  const flying = projects.slice(0, FLIGHT_LIMIT); // the hero's index items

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
                <Tagline text={featured.tagline} />
                <ol className="mt-6 space-y-3">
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
            {/* Where the cards land before they fall in. */}
            <Slots projects={flying} total={projects.length} />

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

      </div>

      {/* The hero's index items, flying into the soup (fixed overlay). */}
      <FlightLayer projects={flying} total={projects.length} overlayRef={overlayRef} dropsRef={dropsRef} />
    </section>
  );
}

/* ---------- pieces ---------- */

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

/** The featured project's one-line promise, e.g. what goes in and what comes out. */
function Tagline({ text }: { text?: string }) {
  if (!text) return null;
  return (
    <p dir="auto" className="mt-4 max-w-[36ch] text-lg leading-snug text-fg/80 wrap-anywhere sm:mt-5 sm:text-xl">
      {text}
    </p>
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
          // Only the current step opens up its description, so five steps still fit a short screen.
          <span
            className={`grid transition-[grid-template-rows] duration-300 ${active ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
          >
            <span className="overflow-hidden">
              <span dir="auto" className="mt-1 line-clamp-2 block text-sm leading-relaxed text-muted wrap-anywhere">
                {firstSentence(feature.text)}
              </span>
            </span>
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
            <Tagline text={featured.tagline} />
            <ol className="mt-6 space-y-3">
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
