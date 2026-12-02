"use client";

import { useEffect, useRef } from "react";

/**
 * Hero artwork: a steaming bowl of soup rendered as monospace ASCII on a
 * canvas. The bowl is shaded like a lit ceramic object, the soup surface
 * ripples, and three wisps of steam drift upward.
 *
 * Purely decorative (aria-hidden) and generated in code, so there are no
 * image files. Performance: cells are grouped into colour buckets and each
 * bucket is drawn as one string per row — a few hundred fillText calls per
 * frame at ~12 fps, paused off-screen and static under reduced motion.
 */

/* ---------- palette ---------- */

const C = {
  night: 0,
  violet: 1,
  steam: 2,
  clayDark: 3,
  clay: 4,
  coral: 5,
  broth: 6,
  cream: 7,
} as const;

const PALETTE: [number, number, number][] = [
  [44, 52, 104], // night
  [122, 92, 196], // violet
  [206, 198, 236], // steam
  [150, 62, 42], // clay, shadow side
  [192, 81, 45], // clay (#C0512D)
  [240, 144, 122], // coral
  [244, 184, 112], // broth
  [246, 234, 216], // cream highlight
];
const ALPHAS = [0.3, 0.7, 1];

const RAMP = " .:-=+*x%#&@";
const SOFT = " .,:~-=+";

/* ---------- tiny deterministic noise ---------- */

function hash2(x: number, y: number, s: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function noise(x: number, y: number, s: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, s);
  const b = hash2(xi + 1, yi, s);
  const c = hash2(xi, yi + 1, s);
  const d = hash2(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (e0: number, e1: number, v: number) => {
  const t = clamp01((v - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

/* ---------- scene ---------- */

interface Bowl {
  cx: number; // centre x, in units of canvas height
  rimY: number; // rim centre y, 0..1 of height
  a: number; // half width, units of height
}

function bowlFor(aspect: number): Bowl {
  if (aspect >= 1.1) return { cx: aspect * 0.74, rimY: 0.58, a: 0.3 };
  if (aspect >= 0.7) return { cx: aspect * 0.7, rimY: 0.8, a: 0.19 };
  return { cx: aspect * 0.58, rimY: 0.8, a: 0.2 };
}

interface Sample {
  b: number; // brightness 0..1
  c: number; // palette index
  soft: boolean; // use the airy ramp (steam)
}

const OUT: Sample = { b: 0, c: 0, soft: false };

/** Brightness and colour of the point (x in height units, y 0..1) at time t. */
function sample(x: number, y: number, t: number, bowl: Bowl, out: Sample): Sample {
  const { cx, rimY, a } = bowl;
  const rimB = a * 0.34; // rim ellipse half height (perspective)
  const depth = a * 0.8;
  const dx = (x - cx) / a;
  const ry = (y - rimY) / rimB;
  const rimE = dx * dx + ry * ry;

  out.soft = false;

  // --- Steam: three wisps rising from the broth.
  let steam = 0;
  if (y < rimY + rimB * 0.4) {
    const height = a * 1.7;
    const rise = (rimY - y) / height;
    if (rise > -0.05 && rise < 1) {
      for (let i = 0; i < 3; i++) {
        const off = (i - 1) * a * 0.36;
        const phase = (y / a) * 4 + t * 1.1 + i * 2.1;
        const xc =
          cx +
          off +
          Math.sin(phase) * a * 0.16 * (0.3 + rise) +
          Math.sin((y / a) * 1.7 - t * 0.5 + i) * a * 0.14 * rise;
        const w = a * (0.09 + 0.17 * rise);
        const k = (x - xc) / w;
        const g = Math.exp(-k * k);
        if (g < 0.02) continue;
        const n = noise((x / a) * 5, (y / a) * 5 + t * 0.9, 11 + i);
        const s = g * smooth(0, 0.1, rise) * Math.pow(1 - clamp01(rise), 1.1) * (0.45 + 1.0 * n);
        steam = Math.max(steam, s);
      }
    }
  }

  // --- Inside the rim: rim band, inner wall, broth.
  if (rimE <= 1) {
    if (rimE > 0.8) {
      // Rim: bright cream at the back, warmer at the front.
      out.b = ry < 0 ? 0.9 : 0.7;
      out.c = ry < 0 ? C.cream : C.coral;
    } else {
      const sy = (y - (rimY + rimB * 0.18)) / (rimB * 0.74);
      const sx = dx / 0.82;
      const soupE = sx * sx + sy * sy;
      if (soupE <= 1) {
        const r = Math.sqrt(soupE);
        const ripple = Math.sin(r * 22 - t * 1.6) * 0.07;
        const tex = noise(x * 60, y * 120, 3);
        const bits = noise((x / a) * 9, (y / a) * 18, 7);
        if (bits > 0.72) {
          out.b = 0.85 + tex * 0.15; // vegetables / herbs
          out.c = bits > 0.8 ? C.cream : C.coral;
        } else {
          out.b = 0.45 + ripple + tex * 0.2 - r * 0.12;
          out.c = C.broth;
        }
      } else {
        // Inner wall: lit at the back, in shadow at the front.
        out.b = sy < 0 ? 0.5 : 0.25;
        out.c = C.clay;
      }
    }
    if (steam > out.b * 0.8) {
      out.b = Math.max(out.b, steam);
      out.c = steam > 0.4 ? C.steam : C.violet;
      out.soft = true;
    }
    return out;
  }

  // --- Outer body: lower half of an ellipsoid, lit from the upper left.
  const ny = (y - rimY) / depth;
  if (y > rimY && dx * dx + ny * ny <= 1) {
    const nz = Math.sqrt(Math.max(0, 1 - dx * dx - ny * ny));
    const lambert = clamp01(-0.55 * dx - 0.3 * ny + 0.78 * nz);
    const spec = Math.pow(clamp01(-0.4 * dx - 0.2 * ny + 0.9 * nz), 24);
    const stripe = Math.abs(ny - 0.42) < 0.05; // a glazed band around the bowl
    const grain = (hash2(Math.floor(x * 900), Math.floor(y * 900), 5) - 0.5) * 0.1;
    out.b = clamp01(0.32 + lambert * 0.6 + spec * 0.5 + (stripe ? 0.15 : 0) + grain);
    out.c = spec > 0.35 ? C.cream : stripe ? C.coral : lambert < 0.2 ? C.clayDark : C.clay;
    return out;
  }

  // --- Foot ring.
  const fy = (y - (rimY + depth * 0.96)) / (a * 0.08);
  if (fy > 0 && fy < 1 && Math.abs(dx) < 0.36) {
    out.b = 0.3 + (1 - Math.abs(dx) / 0.36) * 0.2;
    out.c = C.clayDark;
    return out;
  }

  // --- Steam in open air.
  if (steam > 0.04) {
    out.b = steam;
    out.c = steam > 0.4 ? C.steam : C.violet;
    out.soft = true;
    return out;
  }

  // --- Table shadow and background glow.
  const sx2 = (x - cx) / (a * 1.25);
  const sy2 = (y - (rimY + depth + a * 0.09)) / (a * 0.12);
  const shadow = sx2 * sx2 + sy2 * sy2 < 1;
  const gx = (x - cx) / (a * 2.4);
  const gy = (y - rimY + a * 0.3) / (a * 2.4);
  const glow = Math.exp(-(gx * gx + gy * gy) * 2.2) * 0.22;
  out.b = shadow ? 0.02 : glow;
  out.c = glow > 0.08 ? C.violet : C.night;
  return out;
}

/* ---------- component ---------- */

export default function AsciiField({ className = "" }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const animate = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const family = getComputedStyle(canvas).fontFamily || "monospace";
    let fontSize = 12;
    let cellW = 7;
    let cellH = 14;
    let width = 0;
    let height = 0;
    let visible = true;
    let raf = 0;
    let last = 0;
    const s: Sample = { ...OUT };

    function resize() {
      const rect = canvas!.getBoundingClientRect();
      if (!rect.width || !rect.height) return false;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas!.width = Math.round(width * dpr);
      canvas!.height = Math.round(height * dpr);
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      fontSize = width < 640 ? 10 : 12;
      ctx!.font = `${fontSize}px ${family}`;
      ctx!.textBaseline = "top";
      cellW = ctx!.measureText("M").width || fontSize * 0.6;
      cellH = fontSize * 1.1;
      return true;
    }

    function draw(t: number) {
      ctx!.clearRect(0, 0, width, height);
      const cols = Math.ceil(width / cellW);
      const rows = Math.ceil(height / cellH);
      const aspect = width / height;
      const bowl = bowlFor(aspect);
      const nBuckets = PALETTE.length * ALPHAS.length;
      const rowBuf: (string[] | null)[] = new Array(nBuckets);

      for (let r = 0; r < rows; r++) {
        rowBuf.fill(null);
        const y = (r + 0.5) / rows;
        for (let c = 0; c < cols; c++) {
          const x = ((c + 0.5) / cols) * aspect;
          sample(x, y, t, bowl, s);
          let b = s.b;
          // Sparse texture in empty space, like the dotted grounds in the references.
          if (b < 0.05) b = hash2(c, r, 9) > 0.55 ? 0.09 : 0;
          const ramp = s.soft ? SOFT : RAMP;
          const ch = ramp[Math.min(ramp.length - 1, Math.floor(b * ramp.length))];
          if (ch === " ") continue;
          const ai = b < 0.15 ? 0 : b < 0.5 ? 1 : 2;
          const bi = s.c * ALPHAS.length + ai;
          let buf = rowBuf[bi];
          if (!buf) buf = rowBuf[bi] = new Array(cols).fill(" ");
          buf[c] = ch;
        }
        for (let bi = 0; bi < nBuckets; bi++) {
          const buf = rowBuf[bi];
          if (!buf) continue;
          const [cr, cg, cb] = PALETTE[Math.floor(bi / ALPHAS.length)];
          ctx!.fillStyle = `rgba(${cr},${cg},${cb},${ALPHAS[bi % ALPHAS.length]})`;
          ctx!.fillText(buf.join(""), 0, r * cellH);
        }
      }
    }

    function frame(now: number) {
      raf = requestAnimationFrame(frame);
      if (!visible || now - last < 1000 / 12) return;
      last = now;
      draw(now / 1000);
    }

    const redraw = () => {
      if (resize()) draw(performance.now() / 1000);
    };
    const ro = new ResizeObserver(redraw);
    ro.observe(canvas);
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    io.observe(canvas);
    document.fonts?.ready.then(redraw); // glyph widths are right once the mono font loads

    // Start the steam only after the page has settled, to keep first paint fast.
    const startTimer = animate
      ? window.setTimeout(() => (raf = requestAnimationFrame(frame)), 1200)
      : undefined;

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(startTimer);
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none block h-full w-full font-mono ${className}`}
    />
  );
}
