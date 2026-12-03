"use client";

import { useEffect, useRef } from "react";
import { hash2, noise2, type AsciiScene, type Rgb } from "@/lib/asciiScenes";

/**
 * ASCII art behind a section: a faint field of characters everywhere, and a
 * lit 3D object (see asciiScenes) drawn with denser characters where it is
 * brighter, with a soft wash of colour and a glint of light around it.
 *
 * Drawn once into a canvas when the section comes near the screen, in idle
 * moments so it never blocks scrolling; redrawn when the section's size
 * changes. Static, so the same with reduced motion. Decorative (aria-hidden).
 */

const FIELD = ".:-~^*+<>="; // background characters, sparse to dense
const RAMP = ".:-=+*x%X$#&@WM"; // the object, dark to bright
const LEVELS = 16;

const mix = (a: Rgb, b: Rgb, t: number) =>
  `rgb(${Math.round(a[0] + (b[0] - a[0]) * t)} ${Math.round(a[1] + (b[1] - a[1]) * t)} ${Math.round(a[2] + (b[2] - a[2]) * t)})`;

interface Batch {
  color: string;
  alpha: number;
  bold?: boolean;
  cells: number[]; // x, y, char index — flattened
  chars: string;
}

export default function AsciiBackdrop({ scene }: { scene: AsciiScene }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const box = boxRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    const host = box?.parentElement;
    if (!box || !canvas || !ctx || !host) return;
    const idle = (cb: () => void) =>
      window.requestIdleCallback ? window.requestIdleCallback(cb, { timeout: 400 }) : window.setTimeout(cb, 30);
    const cancel = (id: number) => (window.cancelIdleCallback ? window.cancelIdleCallback(id) : window.clearTimeout(id));
    let near = false;
    let timer = 0;
    let job = 0;
    let drawn = "";

    const draw = () => {
      const W = host.clientWidth;
      const H = Math.min(host.clientHeight, scene.maxHeight ?? Infinity);
      const key = `${W}x${H}`;
      if (!W || !H || key === drawn) return;
      drawn = key;
      cancel(job);

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const size = W < 640 ? 9 : 11;
      const family = getComputedStyle(box).fontFamily || "monospace";
      const regular = `${size}px ${family}`;
      const heavy = `600 ${size}px ${family}`;
      ctx.font = regular;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const cw = ctx.measureText("M").width || size * 0.6;
      const ch = Math.round(size * 1.3);
      const { x: ox, y: oy, s } = scene.place(W, H);
      const gx = ox + scene.glint[0] * s;
      const gy = oy - scene.glint[1] * s;
      const reach = s * 1.9;

      // A wash of colour behind the object, and a soft glint of light.
      const wash = ctx.createRadialGradient(ox, oy, 0, ox, oy, s * 2.6);
      const [wr, wg, wb] = scene.wash;
      wash.addColorStop(0, `rgb(${wr} ${wg} ${wb} / ${scene.washAlpha})`);
      wash.addColorStop(1, `rgb(${wr} ${wg} ${wb} / 0)`);
      ctx.fillStyle = wash;
      ctx.fillRect(0, 0, W, H);
      const glow = ctx.createRadialGradient(gx, gy, 0, gx, gy, s * 0.7);
      glow.addColorStop(0, "rgb(255 255 255 / 0.07)");
      glow.addColorStop(1, "rgb(255 255 255 / 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);

      // Sort every cell into a batch by colour and opacity, so each batch is drawn in one go.
      const field: Batch[] = Array.from({ length: 6 }, (_, i) => ({
        color: mix(scene.tint, scene.light, 0.18 * (i / 5)),
        alpha: 0.085 + 0.13 * (i / 5),
        cells: [],
        chars: FIELD,
      }));
      const object: Batch[] = Array.from({ length: LEVELS }, (_, i) => {
        const l = i / (LEVELS - 1);
        return {
          color: mix(scene.tint, scene.light, Math.pow(l, 1.2)),
          alpha: 0.3 + 0.62 * Math.pow(l, 0.8),
          bold: l >= 0.55, // heavier glyphs in the light, like ink building up
          cells: [],
          chars: RAMP,
        };
      });
      const [bl, br, bb, bt] = scene.bounds ?? [0, 0, 0, 0];
      const shade = scene.shade;
      const cols = Math.ceil(W / cw);
      const rows = Math.ceil(H / ch);
      for (let r = 0; r < rows; r++) {
        const py = r * ch + ch / 2;
        const v = (oy - py) / s;
        for (let c = 0; c < cols; c++) {
          const px = c * cw + cw / 2;
          const u = (px - ox) / s;
          const lum = shade && u >= bl && u <= br && v >= bb && v <= bt ? shade(u, v) : -1;
          if (lum >= 0) {
            const i = Math.round(lum * (LEVELS - 1));
            // Neighbouring characters of similar weight, so the surface reads as texture, not stripes.
            const k = Math.floor(lum * RAMP.length + (hash2(c + 7, r + 3) - 0.5) * 3);
            object[i].cells.push(px, py, Math.max(0, Math.min(RAMP.length - 1, k)));
            continue;
          }
          // The field: runs of similar characters, like the texture of a print.
          const n = noise2(c * 0.11, r * 0.5) * 0.72 + hash2(c, r) * 0.28;
          if (n < 0.3) continue;
          const dx = px - gx;
          const dy = py - gy;
          const g = Math.exp(-(dx * dx + dy * dy) / (reach * reach));
          const k = Math.min(FIELD.length - 1, Math.floor(((n - 0.3) / 0.7) * FIELD.length));
          field[Math.round(g * 5)].cells.push(px, py, k);
        }
      }

      // Draw a few batches per idle moment.
      const queue = [...field, ...object].filter((b) => b.cells.length);
      const next = () => {
        for (let n = 0; n < 4; n++) {
          const b = queue.shift();
          if (!b) return;
          ctx.globalAlpha = b.alpha;
          ctx.fillStyle = b.color;
          ctx.font = b.bold ? heavy : regular;
          const cells = b.cells;
          for (let i = 0; i < cells.length; i += 3) ctx.fillText(b.chars[cells[i + 2]], cells[i], cells[i + 1]);
        }
        ctx.globalAlpha = 1;
        job = idle(next);
      };
      job = idle(next);
    };

    const start = () => document.fonts.ready.then(draw);
    const ro = new ResizeObserver(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => near && draw(), 150);
    });
    ro.observe(host);
    // Only draw once the section is within a screen of the viewport.
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting || near) return;
        near = true;
        io.disconnect();
        start();
      },
      { rootMargin: "100% 0px" },
    );
    io.observe(host);

    return () => {
      ro.disconnect();
      io.disconnect();
      window.clearTimeout(timer);
      cancel(job);
    };
  }, [scene]);

  const fade = scene.maxHeight
    ? "linear-gradient(to bottom, transparent, #000 72px, #000 68%, transparent)"
    : "linear-gradient(to bottom, transparent, #000 72px, #000 calc(100% - 96px), transparent)";
  // A dark base hides the page's dot texture under the art; for a capped scene
  // it fades out with the art, so the dots return below it.
  const base = scene.maxHeight
    ? `linear-gradient(to bottom, var(--ink) ${Math.round(scene.maxHeight * 0.68)}px, transparent ${scene.maxHeight}px)`
    : "var(--ink)";
  return (
    <div
      ref={boxRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden font-mono"
      style={{ background: base }}
    >
      <canvas ref={canvasRef} className="block" style={{ maskImage: fade, WebkitMaskImage: fade }} />
    </div>
  );
}
