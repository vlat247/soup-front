"use client";

import type { RefObject } from "react";

/**
 * Ingredient tags falling into the bowl, for the scroll story. Each tag
 * hops, then drops along an arc into the broth — tumbling, shrinking — and
 * the broth splashes: a ripple in the shader plus a burst of pixel droplets.
 *
 * Everything is a pure function of the story's scroll progress `s`, so
 * scrolling back lifts the tags out again. Positions are written straight to
 * element styles (no React renders while scrolling).
 */

interface Tag {
  el: HTMLElement;
  x: number; // rest centre, stage px
  y: number;
}

export interface TagLayout {
  tags: Tag[];
  bowl: { x: number; y: number; r: number };
}

export interface Splash {
  x: number; // bowl units, y up
  y: number;
  t: number; // performance.now() at impact
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Where each visible tag rests and where the bowl is, in stage coordinates. */
export function measureTags(area: HTMLElement, disc: HTMLElement): TagLayout {
  const ax = area.offsetLeft;
  const ay = area.offsetTop;
  const tags: Tag[] = [];
  area.querySelectorAll<HTMLElement>("[data-tag]").forEach((el) => {
    if (!el.offsetWidth) return; // hidden at this breakpoint
    tags.push({ el, x: ax + el.offsetLeft + el.offsetWidth / 2, y: ay + el.offsetTop + el.offsetHeight / 2 });
  });
  return {
    tags,
    bowl: { x: ax + disc.offsetLeft + disc.offsetWidth / 2, y: ay + disc.offsetTop + disc.offsetHeight / 2, r: disc.offsetWidth / 2 },
  };
}

/** Small per-tag offset so tags don't all land in the same spot (bowl units). */
function jitter(k: number) {
  return { x: (((k * 37) % 5) - 2) * 0.13, y: (((k * 53) % 3) - 1) * 0.1 };
}

/**
 * Pose the tags for progress `s`; they fall one after another, overlapping a
 * little, between `from` and `to`. Returns the indexes of tags that just
 * landed while scrolling forward (for splashes).
 */
export function applyFalling(s: number, prevS: number, from: number, to: number, L: TagLayout): number[] {
  const n = L.tags.length;
  if (!n) return [];
  const step = (to - from) / (n + 0.8); // start-to-start spacing
  const dur = step * 1.8; // each fall overlaps the next one
  const { bowl } = L;
  const landed: number[] = [];

  L.tags.forEach((t, i) => {
    const start = from + i * step;
    const u = clamp01((s - start) / dur);
    const j = jitter(i);
    const tx = bowl.x + j.x * bowl.r;
    const ty = bowl.y - j.y * bowl.r;
    const dir = t.x > bowl.x ? -1 : 1;

    if (u <= 0) {
      t.el.style.opacity = "1";
      t.el.style.transform = "none";
      t.el.dataset.state = "";
      return;
    }
    if (u >= 1) {
      t.el.style.opacity = "0";
      t.el.style.transform = `translate(${tx - t.x}px, ${ty - t.y}px) scale(0.2)`;
      t.el.dataset.state = "";
    } else if (u < 0.18) {
      // A small hop before the fall.
      const h = Math.sin((u / 0.18) * Math.PI);
      t.el.style.opacity = "1";
      t.el.style.transform = `translate(0, ${(-14 * h).toFixed(1)}px) rotate(${(-4 * dir * h).toFixed(1)}deg)`;
      t.el.dataset.state = "falling";
    } else {
      // Ballistic arc into the broth: across with ease, down with gravity.
      const f = (u - 0.18) / 0.82;
      const x = lerp(0, tx - t.x, 1 - Math.pow(1 - f, 2));
      const y = lerp(0, ty - t.y, f * f) - Math.sin(f * Math.PI) * 30;
      t.el.style.opacity = (1 - Math.pow(f, 4)).toFixed(3);
      t.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${(f * f * 120 * dir).toFixed(1)}deg) scale(${(1 - 0.78 * f).toFixed(3)})`;
      t.el.dataset.state = "falling";
    }
    // Splash when the tag reaches the surface while scrolling forward.
    const landAt = start + dur * 0.97;
    if (s >= landAt && prevS < landAt) landed.push(i);
  });
  return landed;
}

/** The splash for tag `k`: shader ripple data, plus pixel droplets in the page. */
export function splashFor(k: number, L: TagLayout, drops: RefObject<HTMLDivElement | null>): Splash {
  const j = jitter(k);
  const x = L.bowl.x + j.x * L.bowl.r;
  const y = L.bowl.y - j.y * L.bowl.r;
  const layer = drops.current;
  if (layer) {
    const colors = ["#ffd08a", "#ff8a5c", "#ec4f8a", "#7a52ee", "#f6efe4", "#ff7a50"];
    for (let i = 0; i < 14; i++) {
      const d = document.createElement("span");
      const size = 3 + Math.round(Math.random() * 3);
      const c = colors[i % colors.length];
      d.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${size}px;height:${size}px;background:${c};box-shadow:0 0 6px ${c}`;
      layer.appendChild(d);
      const dx = (Math.random() - 0.5) * L.bowl.r * 1.4;
      const up = L.bowl.r * (0.25 + Math.random() * 0.45);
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
