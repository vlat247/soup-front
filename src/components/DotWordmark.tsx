"use client";

import { useEffect, useRef } from "react";

/**
 * The company name as a dot matrix, for the footer: the text is rendered
 * off-screen, sampled on a grid, and redrawn as small squares in rust,
 * terracotta and coral with a few bright sparkles.
 *
 * Responsive in two ways: the size fits the width (long names wrap, phones
 * get a finer grid), and the dots are physical — the pointer (or a finger)
 * pushes them away, each scattering at its own angle and weight, a fast
 * pass leaves a wake, and springs pull them back into the letters. The rest
 * twinkle slowly, and the letters fade gently towards transparent at the
 * bottom. The first time it comes into view, a wave of white glitter
 * sweeps across and settles back to orange. 60 fps while anything moves,
 * 30 fps when settled, paused
 * off-screen, static under prefers-reduced-motion. Decorative
 * (aria-hidden); the name is in the page as text elsewhere.
 */

// Subtle burnt orange with slight variation for texture; the last colour is the glitter white.
const PALETTE = ["#6e2e17", "#88391c", "#a04423", "#b54f29", "#c75d31", "#d87648", "#ffe6d2"];
const WEIGHTS = [0.08, 0.18, 0.28, 0.26, 0.14, 0.06, 0];
const WHITE = PALETTE.length - 1;

// The first time the footer comes into view, a wave of white glitter sweeps across.
const GLITTER_SECONDS = 1.9;
const GLITTER_TAIL = 0.5; // a few sparkles linger after the wave

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickColor(r: number) {
  let acc = 0;
  for (let i = 0; i < WEIGHTS.length; i++) {
    acc += WEIGHTS[i];
    if (r < acc) return i;
  }
  return 0;
}

/** Greedy word wrap; words wider than the line are broken by characters. */
function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width <= maxWidth) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    line = "";
    for (const ch of [...word]) {
      if (ctx.measureText(line + ch).width > maxWidth && line) {
        lines.push(line);
        line = "";
      }
      line += ch;
    }
  }
  if (line) lines.push(line);
  return lines;
}

interface Dots {
  x: Float32Array; // home position
  y: Float32Array;
  ox: Float32Array; // displacement from home
  oy: Float32Array;
  vx: Float32Array; // velocity
  vy: Float32Array;
  mass: Float32Array; // heavier dots move less
  spin: Float32Array; // each dot's own deflection, so they scatter in different directions
  size: Float32Array;
  phase: Float32Array;
  color: Uint8Array;
  fade: Float32Array; // opacity from the vertical gradient: solid at the top, fading towards the bottom
  n: number;
}

const PAD = 56; // room around the letters for dots pushed outward
const SPRING = 0.03;
const DAMPING = 0.885;

export default function DotWordmark({ text }: { text: string }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!wrap || !canvas || !ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let dots: Dots | null = null;
    let width = 0;
    let height = 0;
    let cell = 8;
    let raf = 0;
    let last = 0;
    let visible = false;
    // Pointer position (canvas px), its velocity, and k: eases toward 1 while it is over.
    const pointer = { x: -1e4, y: -1e4, vx: 0, vy: 0, k: 0, t: 0 };
    let settled = true;
    let glitterAt = -1; // seconds; when the glitter wave started (-1: not yet)
    let glitterUsed = false;

    function layout() {
      width = wrap!.clientWidth;
      if (!width) return false;
      const family = getComputedStyle(wrap!).fontFamily || "sans-serif";
      cell = width < 640 ? 4 : width < 1024 ? 5 : 6; // fine grid: many dots

      // Fit the text to the width; wrap long names instead of making them tiny.
      const probe = document.createElement("canvas").getContext("2d")!;
      const fontAt = (px: number) => `600 ${px}px ${family}`;
      probe.font = fontAt(100);
      const usable = width * 0.94;
      let size = Math.min((usable / Math.max(1, probe.measureText(text).width)) * 100, width * 0.42, 560);
      // Smallest size before wrapping — but small enough that the longest word fits on a line.
      const longest = Math.max(...text.split(/\s+/).map((w) => probe.measureText(w).width), 1);
      const minSize = Math.max(28, Math.min(width < 640 ? 72 : 120, (usable / longest) * 100));
      let lines = [text];
      if (size < minSize) {
        size = minSize;
        probe.font = fontAt(size);
        lines = wrapLines(probe, text, usable);
      }
      const lineH = size * 0.98;
      // Dot pitch follows the text size, so small names still read.
      cell = Math.max(3, Math.min(cell, Math.round(size / 14)));
      height = Math.ceil(lineH * lines.length + size * 0.3);

      // Render the text off-screen and sample it on the dot grid.
      const off = document.createElement("canvas");
      off.width = Math.ceil(width);
      off.height = height;
      const o = off.getContext("2d", { willReadFrequently: true })!;
      o.font = fontAt(size);
      o.fillStyle = "#fff";
      o.textAlign = "center";
      o.textBaseline = "alphabetic";
      o.direction = "inherit";
      // Each line's ink box, for the top-to-bottom gradient.
      const boxes = lines.map((ln, i) => {
        const base = size * 0.86 + i * lineH;
        const m = o.measureText(ln);
        const top = base - (m.actualBoundingBoxAscent || size * 0.72);
        return { top, span: Math.max(1, base + (m.actualBoundingBoxDescent || 0) - top) };
      });
      lines.forEach((ln, i) => o.fillText(ln, width / 2, size * 0.86 + i * lineH));
      const data = o.getImageData(0, 0, off.width, off.height).data;

      const rnd = mulberry32(1234);
      const xs: number[] = [];
      const ys: number[] = [];
      const ss: number[] = [];
      const ps: number[] = [];
      const cs: number[] = [];
      const ms: number[] = [];
      const sp: number[] = [];
      const fs: number[] = [];
      for (let y = cell / 2; y < height; y += cell) {
        // Where this row sits in its line's letters: 0 at the top, 1 at the bottom.
        const line = boxes[Math.min(boxes.length - 1, Math.max(0, Math.floor((y - boxes[0].top) / lineH)))];
        const g = Math.min(1, Math.max(0, (y - line.top) / line.span));
        const f = Math.min(1, Math.max(0, (g - 0.35) / 0.65));
        const fade = 1 - 0.8 * f * f * (3 - 2 * f); // solid top half, easing towards transparent
        const shift = g < 0.3 ? 1 : g > 0.75 ? -1 : 0; // lighter coral on top, deeper rust below
        for (let x = cell / 2; x < width; x += cell) {
          const a = data[((y | 0) * off.width + (x | 0)) * 4 + 3];
          const r = rnd();
          if (a < 110 || r < 0.04) continue; // a few holes give the texture
          xs.push(x);
          ys.push(y);
          ss.push(cell * (0.46 + rnd() * 0.24));
          ps.push(rnd() * Math.PI * 2);
          cs.push(Math.max(0, Math.min(WHITE - 1, pickColor(rnd()) + shift)));
          fs.push(fade);
          ms.push(0.6 + rnd() * 0.9);
          sp.push((rnd() - 0.5) * 1.3); // up to about ±37°
        }
      }
      dots = {
        x: Float32Array.from(xs),
        y: Float32Array.from(ys),
        ox: new Float32Array(xs.length),
        oy: new Float32Array(xs.length),
        vx: new Float32Array(xs.length),
        vy: new Float32Array(xs.length),
        mass: Float32Array.from(ms),
        spin: Float32Array.from(sp),
        size: Float32Array.from(ss),
        phase: Float32Array.from(ps),
        color: Uint8Array.from(cs),
        fade: Float32Array.from(fs),
        n: xs.length,
      };

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas!.width = Math.round(width * dpr);
      canvas!.height = Math.round((height + PAD * 2) * dpr);
      canvas!.style.height = `${height + PAD * 2}px`;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, dpr * PAD);
      return true;
    }

    /** One physics step: push away from the pointer, add its wake, spring home. */
    function step() {
      if (!dots) return;
      const { x, y, ox, oy, vx, vy, mass, spin, n } = dots;
      const reach = cell * 16;
      const reach2 = reach * reach;
      const push = cell * 1.15 * pointer.k;
      let energy = 0;
      for (let i = 0; i < n; i++) {
        if (pointer.k > 0.01) {
          const dx = x[i] + ox[i] - pointer.x;
          const dy = y[i] + oy[i] - pointer.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < reach2 && d2 > 0.01) {
            const d = Math.sqrt(d2);
            const f = (push * (1 - d / reach) ** 2) / mass[i];
            // Away from the pointer, turned by this dot's own angle.
            const c = Math.cos(spin[i]);
            const sn = Math.sin(spin[i]);
            const nx = dx / d;
            const ny = dy / d;
            vx[i] += (nx * c - ny * sn) * f + pointer.vx * 0.09 * (1 - d / reach);
            vy[i] += (nx * sn + ny * c) * f + pointer.vy * 0.09 * (1 - d / reach);
          }
        }
        vx[i] = (vx[i] - ox[i] * SPRING) * DAMPING;
        vy[i] = (vy[i] - oy[i] * SPRING) * DAMPING;
        ox[i] += vx[i];
        oy[i] += vy[i];
        energy += Math.abs(ox[i]) + Math.abs(vx[i]) + Math.abs(oy[i]) + Math.abs(vy[i]);
      }
      settled = pointer.k < 0.01 && energy < n * 0.02;
      if (settled) {
        ox.fill(0);
        oy.fill(0);
        vx.fill(0);
        vy.fill(0);
      }
    }

    function draw(t: number) {
      if (!dots) return;
      ctx!.clearRect(0, -PAD, width, height + PAD * 2);
      const { x, y, ox, oy, size, phase, color, fade, n } = dots;
      // Glitter wave: a band of white sparkles moving left to right.
      const g = glitterAt < 0 ? -1 : (t - glitterAt) / GLITTER_SECONDS;
      const glitter = g >= 0 && g < 1 + GLITTER_TAIL;
      const front = -0.15 * width + Math.min(g, 1) * width * 1.3;
      const band = width * 0.17;
      const tick = Math.floor(t * 10); // sparkles re-roll 10 times a second
      const linger = glitter ? 0.012 * Math.max(0, 1 - Math.max(0, g - 0.2) / (1 + GLITTER_TAIL - 0.2)) : 0;
      for (let i = 0; i < n; i++) {
        let s = size[i];
        let c = color[i];
        let alpha = reduce ? 0.8 : 0.76 + 0.07 * Math.sin(t * 0.9 + phase[i]);
        if (glitter) {
          const d = g <= 1 ? (x[i] - front) / band : 9;
          const k = Math.exp(-d * d);
          const roll = (((i * 2654435761) ^ (tick * 40503)) >>> 0) % 1000 / 1000;
          if (roll < k * 0.15 + linger) {
            c = WHITE; // a sprinkle of small warm-white sparkles
            alpha = 0.85;
          } else if (k > 0.4) {
            c = Math.min(WHITE - 1, c + 1); // the band glows a touch warmer
          }
        }
        alpha *= fade[i];
        // Displaced dots glow: hotter the further they've been pushed.
        const disp = Math.abs(ox[i]) + Math.abs(oy[i]);
        if (disp > 0.5) {
          const k = Math.min(1, disp / (cell * 4));
          s *= 1 + 0.5 * k;
          c = Math.min(PALETTE.length - 1, c + Math.round(3 * k));
          alpha = Math.min(1, alpha + 0.4 * k);
        }
        ctx!.globalAlpha = alpha;
        ctx!.fillStyle = PALETTE[c];
        ctx!.fillRect(x[i] + ox[i] - s / 2, y[i] + oy[i] - s / 2, s, s);
      }
      ctx!.globalAlpha = 1;
    }

    function frame(now: number) {
      raf = requestAnimationFrame(frame);
      if (!visible) return;
      const glittering = glitterAt >= 0 && now / 1000 - glitterAt < GLITTER_SECONDS * (1 + GLITTER_TAIL);
      const active = !settled || pointer.k > 0.01 || pointer.x > -1e3 || glittering;
      if (!active && now - last < 1000 / 30) return; // 30 fps twinkle when calm
      last = now;
      pointer.k += ((pointer.x > -1e3 ? 1 : 0) - pointer.k) * 0.2;
      pointer.vx *= 0.8; // the wake fades when the pointer stops
      pointer.vy *= 0.8;
      step();
      draw(now / 1000);
    }

    // Sample the text only once the footer is near the screen, not during page load.
    let near = false;
    const relayout = () => {
      if (near && layout()) draw(performance.now() / 1000);
    };
    const ro = new ResizeObserver(relayout);
    ro.observe(wrap);
    document.fonts?.ready.then(relayout); // measure with the real font once it loads
    const nearIo = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting || near) return;
        near = true;
        nearIo.disconnect();
        relayout();
      },
      { rootMargin: "100% 0px" },
    );
    nearIo.observe(wrap);
    const io = new IntersectionObserver(
      ([e]) => {
        visible = e.isIntersecting;
        // Glitter once, the first time a good part of the wordmark is in view.
        if (!reduce && !glitterUsed && e.intersectionRatio >= 0.35) {
          glitterUsed = true;
          glitterAt = performance.now() / 1000 + 0.15;
        }
      },
      { threshold: [0, 0.35] },
    );
    io.observe(wrap);

    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top - PAD;
      const now = performance.now();
      if (pointer.x > -1e3 && now - pointer.t < 100) {
        pointer.vx = Math.max(-40, Math.min(40, x - pointer.x));
        pointer.vy = Math.max(-40, Math.min(40, y - pointer.y));
      }
      pointer.x = x;
      pointer.y = y;
      pointer.t = now;
      settled = false;
    };
    const onLeave = () => {
      pointer.x = pointer.y = -1e4;
      pointer.vx = pointer.vy = 0;
    };
    const onUp = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") onLeave(); // a lifted finger stops pushing
    };
    if (!reduce) {
      wrap.addEventListener("pointermove", onMove);
      wrap.addEventListener("pointerdown", onMove); // a tap pushes too
      wrap.addEventListener("pointerleave", onLeave);
      wrap.addEventListener("pointercancel", onLeave);
      wrap.addEventListener("pointerup", onUp);
      raf = requestAnimationFrame(frame);
    }

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      nearIo.disconnect();
      wrap.removeEventListener("pointermove", onMove);
      wrap.removeEventListener("pointerdown", onMove);
      wrap.removeEventListener("pointerleave", onLeave);
      wrap.removeEventListener("pointercancel", onLeave);
      wrap.removeEventListener("pointerup", onUp);
    };
  }, [text]);

  return (
    // Negative margins hide the canvas padding from the layout.
    <div ref={wrapRef} aria-hidden="true" className="relative w-full font-sans" style={{ margin: `-${PAD}px 0` }}>
      <canvas ref={canvasRef} className="block w-full" style={{ height: 160 + PAD * 2 }} />
    </div>
  );
}
