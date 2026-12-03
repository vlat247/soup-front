"use client";

import { useEffect, useRef } from "react";

/**
 * A faint ordered-dither texture behind the whole page: two soft glows
 * (violet top right, warm bottom left) rendered through an 8×8 Bayer
 * matrix, so the light breaks into dot patterns like a dithered print.
 *
 * Drawn once into a small canvas at 1/3 resolution and scaled up with
 * crisp pixels; redrawn only when the window size changes. Static, so it is
 * the same with or without prefers-reduced-motion. Decorative (aria-hidden).
 */

const PIXEL = 3; // CSS px per dither pixel

// 8×8 Bayer matrix, thresholds 0..1.
const BAYER = [
  0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22,
  3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21,
].map((v) => (v + 0.5) / 64);

const VIOLET = [122, 92, 196];
const WARM = [255, 138, 92];
const NEUTRAL = [170, 172, 196];

function paint(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const img = ctx.createImageData(w, h);
  const d = img.data;
  // Measure glow size against the shorter side, so on a tall phone screen the
  // glows stay in their corners instead of washing over the whole page.
  const sx = w / Math.min(w, h);
  const sy = h / Math.min(w, h);
  for (let y = 0; y < h; y++) {
    const ny = y / h;
    for (let x = 0; x < w; x++) {
      const nx = x / w;
      // Two soft glows and a faint floor everywhere.
      const vx = (nx - 0.88) * sx;
      const vy = (ny - 0.08) * sy;
      const violet = Math.exp(-(vx * vx + vy * vy) * 2.2);
      const wx = (nx - 0.08) * sx;
      const wy = (ny - 0.98) * sy;
      const warm = Math.exp(-(wx * wx + wy * wy) * 2.6);
      const level = 0.035 + violet * 0.3 + warm * 0.24;
      if (level <= BAYER[(y & 7) * 8 + (x & 7)]) continue;
      const total = violet + warm + 0.15;
      const i = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) {
        d[i + c] = (VIOLET[c] * violet + WARM[c] * warm + NEUTRAL[c] * 0.15) / total;
      }
      d[i + 3] = 34; // ~13% opacity: a texture, not a pattern you read
    }
  }
  ctx.putImageData(img, 0, 0);
}

export default function DitherBackground() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let timer = 0;
    let idle = 0;
    const draw = () => {
      const w = Math.ceil(window.innerWidth / PIXEL);
      const h = Math.ceil(window.innerHeight / PIXEL);
      if (canvas.width === w && canvas.height === h) return;
      canvas.width = w;
      canvas.height = h;
      paint(ctx, w, h);
    };
    // First paint when the browser is idle, so it never delays the page.
    const ric = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 200));
    idle = ric(draw) as unknown as number;
    const onResize = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(draw, 150);
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.clearTimeout(timer);
      window.cancelIdleCallback?.(idle);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-20 h-full w-full"
      style={{ imageRendering: "pixelated" }}
    />
  );
}
