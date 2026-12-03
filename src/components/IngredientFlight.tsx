"use client";

import type { RefObject } from "react";
import type { Project } from "@/lib/types";
import { statusGroup } from "@/lib/status";
import { firstSentence } from "@/lib/text";

/**
 * The first projects travel from the hero's index line into the soup.
 *
 * At the top of the page they are ordinary index items (number, status,
 * name, one-line description). As the story scrolls in, each one lifts out
 * of the line and morphs into an ingredient card — the description fades,
 * the card shrinks, its frame and pixel corner brackets fade in — and lands
 * in its slot above the bowl. Then, as the story goes on, the cards hop and
 * fall into the broth one by one, and the broth splashes.
 *
 * The moving cards are copies in a fixed overlay; while they fly, the
 * originals in the hero are hidden (html[data-flight="on"]). Everything is a
 * pure function of scroll, so scrolling back reverses it.
 */

export const FLIGHT_LIMIT = 4;

// Share of the story's scroll-in (t, 0..1) over which index items become
// cards: the last stretch, when the bowl has almost reached its place (its
// glide is eased, so at t = 0.75 it is ~95% there).
const MORPH_FROM = 0.75;
const MORPH_TO = 1;

export interface Splash {
  x: number; // bowl units, y up
  y: number;
  t: number; // performance.now() at impact
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** What an index item shows — shared by the hero line and the flying copy, so they match exactly. */
export function IndexItemBody({ project: p, index }: { project: Project; index: number }) {
  const line = p.summary ? firstSentence(p.summary) : p.tagline;
  return (
    <>
      <span className="flex items-baseline justify-between gap-3">
        <span className="label">{String(index + 1).padStart(2, "0")}</span>
        <span dir="auto" className="label min-w-0 truncate">
          {statusGroup(p.status).title}
        </span>
      </span>
      <span dir="auto" className="text-lg font-medium tracking-[-0.015em] wrap-anywhere transition-colors group-hover:text-accent">
        {p.name}
      </span>
      {line && (
        <span dir="auto" className="line-clamp-3 text-sm leading-relaxed text-muted wrap-anywhere">
          {line}
        </span>
      )}
    </>
  );
}

/** What an ingredient card shows — shared by the invisible slots and the flying copy. */
function TagBody({ project: p }: { project: Project }) {
  return (
    <>
      <span className="flex items-center gap-2">
        <span aria-hidden="true" className={`size-1.5 shrink-0 ${p.status === "released" ? "bg-accent" : "bg-faint"}`} />
        <span dir="auto" className="min-w-0 truncate text-sm font-medium">
          {p.name}
        </span>
      </span>
      <span dir="ltr" className="mt-0.5 block truncate font-mono text-[10px] text-faint">
        ~/{p.id}
      </span>
    </>
  );
}

function MoreBody({ count }: { count: number }) {
  return (
    <span className="block font-mono text-xs text-muted">
      +{count} more
      <span className="mt-0.5 block text-[10px] text-faint">in the list below</span>
    </span>
  );
}

const TAG_BOX = "max-w-[11rem] px-3 py-2 sm:max-w-[13rem]";

/** The cards' landing places above the bowl: laid out like real cards, but invisible. */
export function Slots({ projects, total }: { projects: Project[]; total: number }) {
  const more = total - projects.length;
  return (
    <ul aria-hidden="true" className="invisible flex max-w-xl flex-wrap justify-center gap-2.5">
      {projects.map((p) => (
        <li key={p.id} data-slot={p.id} className={`story-tag min-w-0 ${TAG_BOX}`}>
          <TagBody project={p} />
        </li>
      ))}
      {more > 0 && (
        <li data-slot="+more" className="story-tag px-3 py-2">
          <MoreBody count={more} />
        </li>
      )}
    </ul>
  );
}

/** The flying copies, in a fixed overlay above the page. */
export function FlightLayer({
  projects,
  total,
  overlayRef,
  dropsRef,
}: {
  projects: Project[];
  total: number;
  overlayRef: RefObject<HTMLDivElement | null>;
  dropsRef: RefObject<HTMLDivElement | null>;
}) {
  const more = total - projects.length;
  return (
    <div ref={overlayRef} aria-hidden="true" className="pointer-events-none fixed inset-0 z-20" style={{ visibility: "hidden" }}>
      {projects.map((p, i) => (
        <div key={p.id} data-card={p.id} className="absolute top-0 left-0 overflow-hidden will-change-transform">
          <div data-chrome className="story-tag absolute inset-0" style={{ opacity: 0 }} />
          <div data-index className="absolute top-0 left-0 flex flex-col gap-2.5 border-t border-line pt-4 pb-4">
            <IndexItemBody project={p} index={i} />
          </div>
          <div data-tagbody className="absolute inset-0 px-3 py-2" style={{ opacity: 0 }}>
            <TagBody project={p} />
          </div>
        </div>
      ))}
      {more > 0 && (
        <div data-card="+more" className="absolute top-0 left-0 overflow-hidden will-change-transform">
          <div data-chrome className="story-tag absolute inset-0" />
          <div data-tagbody className="absolute inset-0 px-3 py-2">
            <MoreBody count={more} />
          </div>
        </div>
      )}
      <div ref={dropsRef} className="absolute inset-0" />
    </div>
  );
}

/* ---------- per-frame choreography ---------- */

interface Item {
  card: HTMLElement;
  chrome: HTMLElement | null;
  index: HTMLElement | null;
  tag: HTMLElement | null;
  source: HTMLElement | null; // the hero index item (none for "+N more")
  slot: HTMLElement;
}

export interface Flight {
  items: Item[];
  disc: HTMLElement;
}

/** Find the cards, their sources in the hero and their slots in the stage. */
export function collectFlight(overlay: HTMLElement, stage: HTMLElement, disc: HTMLElement): Flight {
  const items: Item[] = [];
  overlay.querySelectorAll<HTMLElement>("[data-card]").forEach((card) => {
    const id = card.dataset.card!;
    const slot = stage.querySelector<HTMLElement>(`[data-slot="${CSS.escape(id)}"]`);
    if (!slot) return;
    items.push({
      card,
      chrome: card.querySelector("[data-chrome]"),
      index: card.querySelector("[data-index]"),
      tag: card.querySelector("[data-tagbody]"),
      source: id === "+more" ? null : document.querySelector<HTMLElement>(`[data-ingredient="${CSS.escape(id)}"]`),
      slot,
    });
  });
  return { items, disc };
}

/** Small per-card offset so cards don't all land in the same spot (bowl units). */
function jitter(k: number) {
  return { x: (((k * 37) % 5) - 2) * 0.13, y: (((k * 53) % 3) - 1) * 0.1 };
}

/**
 * Pose everything. `t` is how far the story has scrolled in (0..1, the bowl's
 * glide); `s` is progress inside the story. Cards fall between `from` and `to`
 * of `s`. Returns the cards that just landed while scrolling forward.
 */
export function updateFlight(F: Flight, overlay: HTMLElement, t: number, s: number, prevS: number, from: number, to: number) {
  // Morph index item → card only in the second half of the scroll-in: the
  // line stays a plain index until it has been scrolled well up the screen.
  const m = clamp01((t - MORPH_FROM) / (MORPH_TO - MORPH_FROM));
  const on = m > 0.001 || s > 0;
  overlay.style.visibility = on ? "visible" : "hidden";
  document.documentElement.toggleAttribute("data-flight", on);
  if (!on) return [] as number[];

  const n = F.items.length;
  const step = (to - from) / (n + 0.8);
  const dur = step * 1.8;
  const b = F.disc.getBoundingClientRect();
  const bowl = { x: b.left + b.width / 2, y: b.top + b.height / 2, r: b.width / 2 };
  const landed: number[] = [];

  F.items.forEach((it, k) => {
    const dst = it.slot.getBoundingClientRect();
    const src = it.source?.getBoundingClientRect();
    let cx: number, cy: number, w: number, h: number;

    if (src && src.width) {
      // Shrink and move vertically first; slide sideways only once small,
      // so neighbouring items never run into each other.
      const ms = ease(clamp01(m / 0.4));
      const my = 1 - Math.pow(1 - m, 2);
      const mx = ease(clamp01((m - 0.25) / 0.75));
      cx = lerp(src.left + src.width / 2, dst.left + dst.width / 2, mx);
      cy = lerp(src.top + src.height / 2, dst.top + dst.height / 2, my);
      w = lerp(src.width, dst.width, ms);
      h = lerp(src.height, dst.height, ms);
      if (it.index) {
        it.index.style.width = `${src.width}px`;
        // Index text out first, then card text in — never both at once.
        it.index.style.opacity = (1 - clamp01((m - 0.02) / 0.2)).toFixed(3);
      }
      if (it.tag) it.tag.style.opacity = clamp01((m - 0.2) / 0.18).toFixed(3);
      if (it.chrome) it.chrome.style.opacity = clamp01(m / 0.3).toFixed(3);
    } else {
      // "+N more" has no source: it fades in at its slot.
      cx = dst.left + dst.width / 2;
      cy = dst.top + dst.height / 2;
      w = dst.width;
      h = dst.height;
      it.card.style.opacity = m.toFixed(3);
    }

    // Falling into the soup.
    const start = from + k * step;
    const u = clamp01((s - start) / dur);
    let fall = "";
    let alpha = 1;
    it.chrome?.setAttribute("data-state", u > 0 && u < 1 ? "falling" : "");
    if (u > 0) {
      const j = jitter(k);
      const tx = bowl.x + j.x * bowl.r - cx;
      const ty = bowl.y - j.y * bowl.r - cy;
      const dir = cx > bowl.x ? -1 : 1;
      if (u < 0.18) {
        const hop = Math.sin((u / 0.18) * Math.PI);
        fall = `translate(0px, ${(-14 * hop).toFixed(1)}px) rotate(${(-4 * dir * hop).toFixed(1)}deg)`;
      } else {
        const f = (u - 0.18) / 0.82;
        const x = tx * (1 - Math.pow(1 - f, 2));
        const y = ty * f * f - Math.sin(f * Math.PI) * 30;
        fall = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${(f * f * 120 * dir).toFixed(1)}deg) scale(${(1 - 0.78 * f).toFixed(3)})`;
        alpha = 1 - Math.pow(f, 4);
      }
      const landAt = start + dur * 0.97;
      if (s >= landAt && prevS < landAt) landed.push(k);
    }
    if (src) it.card.style.opacity = (u >= 1 ? 0 : alpha).toFixed(3);
    else if (u > 0) it.card.style.opacity = (u >= 1 ? 0 : alpha * m).toFixed(3);

    it.card.style.width = `${w.toFixed(1)}px`;
    it.card.style.height = `${h.toFixed(1)}px`;
    it.card.style.transform = `translate(${(cx - w / 2).toFixed(1)}px, ${(cy - h / 2).toFixed(1)}px) ${fall}`;
  });
  return landed;
}

/** The splash for card `k`: shader ripple data, plus pixel droplets over the bowl. */
export function splashFor(k: number, F: Flight, drops: RefObject<HTMLDivElement | null>): Splash {
  const j = jitter(k);
  const b = F.disc.getBoundingClientRect();
  const r = b.width / 2;
  const x = b.left + r + j.x * r;
  const y = b.top + r - j.y * r;
  const layer = drops.current;
  if (layer) {
    const colors = ["#ffd08a", "#ff8a5c", "#ec4f8a", "#7a52ee", "#f6efe4", "#ff7a50"];
    for (let i = 0; i < 14; i++) {
      const d = document.createElement("span");
      const size = 3 + Math.round(Math.random() * 3);
      const c = colors[i % colors.length];
      d.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${size}px;height:${size}px;background:${c};box-shadow:0 0 6px ${c}`;
      layer.appendChild(d);
      const dx = (Math.random() - 0.5) * r * 1.4;
      const up = r * (0.25 + Math.random() * 0.45);
      d.animate(
        [
          { transform: "translate(0, 0)", opacity: 1 },
          { transform: `translate(${dx * 0.6}px, ${-up}px)`, opacity: 1, offset: 0.45 },
          { transform: `translate(${dx}px, ${up * 0.15}px)`, opacity: 0 },
        ],
        { duration: 650 + Math.random() * 300, easing: "cubic-bezier(.2,.7,.3,1)" },
      ).onfinish = () => d.remove();
    }
  }
  return { x: j.x, y: j.y, t: performance.now() };
}
