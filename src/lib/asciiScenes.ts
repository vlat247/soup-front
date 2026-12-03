/**
 * ASCII art behind the home page's lower sections: a glow of light in a
 * field of characters (Numbers) and a bowl of soup (Projects). The bowl is
 * a small 3D scene, shaded with a key and a fill light and turned into
 * characters by brightness in AsciiBackdrop.
 *
 * Coordinates: `shade(x, y)` gets a point on the screen in object units,
 * x to the right and y up, relative to the scene's origin, and returns the
 * brightness there (0..1), or -1 where there is no object.
 */

export type Rgb = readonly [number, number, number];

export interface AsciiScene {
  /** Character colour in shadow and in the background field. */
  tint: Rgb;
  /** Character colour in the highlights. */
  light: Rgb;
  /** A soft wash of colour behind the object, and how strong it is. */
  wash: Rgb;
  washAlpha: number;
  /** Where the object sits: its origin in CSS px and CSS px per object unit. */
  place: (width: number, height: number) => { x: number; y: number; s: number };
  /** Where the light glints, in object units; the background brightens around it. */
  glint: readonly [number, number];
  /** The object, if any: its extent in object units [left, right, bottom, top] and its shading. */
  bounds?: readonly [number, number, number, number];
  shade?: (x: number, y: number) => number;
  /** Tallest the art gets, in CSS px; below that it fades out (for long sections). */
  maxHeight?: number;
}

type V3 = [number, number, number];

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
/** Rotate about X (tilts the top towards or away from the viewer), then about Y. */
function turn(v: V3, ax: number, ay: number): V3 {
  const cx = Math.cos(ax);
  const sx = Math.sin(ax);
  const y = v[1] * cx - v[2] * sx;
  const z = v[1] * sx + v[2] * cx;
  const cy = Math.cos(ay);
  const sy = Math.sin(ay);
  return [v[0] * cy + z * sy, y, -v[0] * sy + z * cy];
}

/** Deterministic hash and smooth value noise, so the art is the same on every load. */
export function hash2(x: number, y: number) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function noise2(x: number, y: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi);
  const b = hash2(xi + 1, yi);
  const c = hash2(xi, yi + 1);
  const d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

// Light from the upper left, a little in front; the viewer looks along +z.
const LIGHT: V3 = norm([-0.55, 0.62, -0.56]);
const FILL: V3 = norm([0.7, 0.05, -0.7]); // a weaker light from the right, so shadows keep some shape
const VIEW: V3 = [0, 0, -1];

function lighting(n: V3, l: V3, v: V3, shine = 28, f: V3 = FILL) {
  const diff = Math.max(0, dot(n, l)) + 0.3 * Math.max(0, dot(n, f));
  const h = norm([l[0] + v[0], l[1] + v[1], l[2] + v[2]]);
  const spec = Math.pow(Math.max(0, dot(n, h)), shine);
  const rim = Math.pow(1 - Math.abs(dot(n, v)), 3) * 0.12; // keeps the outline readable
  return { diff, spec, rim };
}

/**
 * Sphere-trace a signed distance field with an orthographic camera.
 * The object is tilted by `ax` and turned by `ay`; returns the hit point and
 * normal in object space, with the light and view directions in that space.
 */
function trace(sdf: (p: V3) => number, x: number, y: number, ax: number, ay: number) {
  const o = turn([x, y, -4], ax, ay);
  const d = turn([0, 0, 1], ax, ay);
  let t = 0;
  for (let i = 0; i < 72; i++) {
    const p: V3 = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
    const dist = sdf(p);
    if (dist < 0.0015) {
      const e = 0.002;
      const n = norm([
        sdf([p[0] + e, p[1], p[2]]) - sdf([p[0] - e, p[1], p[2]]),
        sdf([p[0], p[1] + e, p[2]]) - sdf([p[0], p[1] - e, p[2]]),
        sdf([p[0], p[1], p[2] + e]) - sdf([p[0], p[1], p[2] - e]),
      ]);
      return { p, n, l: turn(LIGHT, ax, ay), v: turn(VIEW, ax, ay), f: turn(FILL, ax, ay) };
    }
    t += dist;
    if (t > 8) break;
  }
  return null;
}

/** A thin hemispherical shell, open at the top (y = 0), radius r. */
function bowlShell(p: V3, r: number, wall: number) {
  return Math.max(Math.abs(Math.hypot(p[0], p[1], p[2]) - r) - wall, p[1]);
}
/** A flat disc of liquid at height h inside a hemisphere of radius r. */
function liquid(p: V3, r: number, h: number) {
  const rr = Math.sqrt(Math.max(0, r * r - h * h)) - 0.01;
  return Math.max(Math.abs(p[1] - h) - 0.008, Math.hypot(p[0], p[2]) - rr);
}
/** Concentric ripples on a liquid surface, as if something just dropped in. */
function ripple(x: number, z: number, cx: number, cz: number) {
  const d = Math.hypot(x - cx, z - cz);
  return 0.5 + 0.5 * Math.sin(d * 26) * Math.exp(-d * 1.6);
}

/* ---------- Numbers: just the light — a silver glow in the field, no object ---------- */

export const glowScene: AsciiScene = {
  tint: [118, 118, 132],
  light: [246, 246, 250],
  wash: [190, 190, 210],
  washAlpha: 0.035,
  glint: [-0.2, 0.05], // where the ball used to be, so the light stays on screen
  place: (w, h) => {
    const s = Math.min(0.46 * h, 0.3 * w, 320);
    return { x: w - s * 0.3, y: h * 0.52, s };
  },
};

/* ---------- Projects: a bowl of soup seen from above, with steam ---------- */

const BOWL_TILT = 0.4; // top towards the viewer: we see the broth and the side of the bowl
const BROTH = -0.24;
const bowlSdf = (p: V3) => {
  const shell = bowlShell(p, 1, 0.045);
  const foot = Math.hypot(Math.hypot(p[0], p[2]) - 0.34, p[1] + 0.97) - 0.045;
  return Math.min(shell, foot, liquid(p, 1, BROTH));
};

export const bowlScene: AsciiScene = {
  tint: [196, 98, 54],
  light: [255, 236, 214],
  wash: [150, 58, 24],
  washAlpha: 0.32,
  bounds: [-1.1, 1.1, -1.15, 1.6],
  glint: [-0.3, 0.2],
  maxHeight: 1000,
  place: (w, h) => {
    const s = Math.min(0.24 * w, 230, h * 0.26);
    return { x: w * 0.79, y: Math.min(h * 0.4, 380), s };
  },
  shade: (x, y) => {
    const hit = trace(bowlSdf, x, y, BOWL_TILT, 0);
    if (!hit) {
      // Steam: three wavering strands rising above the bowl.
      if (y < 0.3) return -1;
      for (let k = 0; k < 3; k++) {
        const cx = -0.34 + k * 0.32 + 0.09 * Math.sin(y * 5.5 + k * 2.1);
        const w = 0.035 + 0.025 * (y - 0.3);
        if (Math.abs(x - cx) < w) return clamp01(0.36 * (1 - (y - 0.3) / 1.3));
      }
      return -1;
    }
    const { p, n, l, v, f } = hit;
    const { diff, spec, rim } = lighting(n, l, v, 30, f);
    if (Math.abs(p[1] - BROTH) < 0.02 && Math.hypot(p[0], p[2]) < 0.97) {
      return clamp01(0.16 + 0.34 * ripple(p[0], p[2], 0.22, -0.12) * (0.6 + 0.4 * diff) + 0.6 * spec);
    }
    return clamp01(0.14 + 0.64 * diff + 0.5 * spec + rim);
  },
};
