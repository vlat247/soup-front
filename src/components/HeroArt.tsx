"use client";

import { useEffect, useRef, type RefObject } from "react";

/**
 * The bowl of soup seen from above, drawn by a WebGL fragment shader. The
 * broth is a stirred spectral gradient printed through a halftone screen;
 * hairline ripples spread around the bowl on a dark field with faint axes,
 * a few stars and film grain.
 *
 * Where the bowl sits, how big it is and how "hot" it is come from `track`,
 * read on every frame, so the page can move it with the scroll (from the
 * hero to the centre of the story) and heat it up as the story goes on.
 * Decorative only (aria-hidden).
 *
 * Performance: one full-screen triangle per frame on the GPU — 60 fps while
 * the page scrolls, 30 fps when idle, paused off-screen and in background
 * tabs. Under prefers-reduced-motion nothing animates on its own; it only
 * redraws when the page scrolls or resizes. Without WebGL — or with only
 * software rendering, where the shader would stall the page — the
 * `fallback` elements get a CSS gradient bowl instead (class
 * `hero-disc-fallback`). The shader compiles in parallel where supported.
 */

export interface Disc {
  x: number; // centre, viewport CSS px
  y: number;
  r: number; // radius, CSS px
  heat: number; // 0..1: faster stir, brighter broth and halo
  splash?: { x: number; y: number; age: number }; // impact point in bowl units (y up), seconds since impact
}

const VERT = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const FRAG = `
precision highp float;

uniform vec2 uRes;     // drawing buffer size, px
uniform vec2 uCenter;  // bowl centre, buffer px (origin bottom-left)
uniform float uRadius; // bowl radius, buffer px
uniform float uScale;  // buffer px per CSS px
uniform float uTime;
uniform float uStir;   // accumulated stirring phase
uniform float uHeat;   // 0..1
uniform vec3 uSplash;  // impact point (bowl units, y up) and seconds since impact

float hash(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = p * 2.02 + 17.0;
    a *= 0.5;
  }
  return v;
}

// Ordered (Bayer) dither thresholds, 0..1, for an 8x8 screen.
float bayer2(vec2 a) {
  a = floor(a);
  return fract(a.x / 2.0 + a.y * a.y * 0.75);
}
float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }
float bayer8(vec2 a) { return bayer4(0.5 * a) * 0.25 + bayer2(a); }

mat2 rot(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, -s, s, c);
}

// Spectral light: deep navy → blue → violet → rose → coral → amber → cream.
vec3 spectrum(float t) {
  float s = fract(t) * 7.0;
  vec3 navy = vec3(0.035, 0.045, 0.14);
  vec3 c = navy;
  c = mix(c, vec3(0.12, 0.20, 0.74), smoothstep(0.0, 1.0, s));
  c = mix(c, vec3(0.45, 0.29, 0.87), smoothstep(1.0, 2.0, s));
  c = mix(c, vec3(0.93, 0.31, 0.52), smoothstep(2.0, 3.0, s));
  c = mix(c, vec3(1.00, 0.55, 0.36), smoothstep(3.0, 4.0, s));
  c = mix(c, vec3(1.00, 0.80, 0.52), smoothstep(4.0, 5.0, s));
  c = mix(c, vec3(0.98, 0.95, 0.89), smoothstep(5.0, 6.0, s));
  c = mix(c, navy, smoothstep(6.0, 7.0, s));
  return c;
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  vec2 p = (frag - uCenter) / uRadius;
  float r = length(p);
  float px = 1.0 / uRadius;      // one buffer px, in bowl units
  float css = uScale / uRadius;  // one CSS px, in bowl units
  float t = uTime;
  vec2 L = normalize(vec2(-0.55, 0.85)); // light from the upper left

  vec3 col = vec3(0.035, 0.035, 0.043);
  float outside = smoothstep(1.0, 1.0 + 2.0 * px, r);

  // Spectral halo around the bowl, softer on the shadow side, stronger when hot.
  float ang = atan(p.y, p.x);
  vec3 halo = spectrum(ang / 6.28318 + uStir * 0.17 + 0.3);
  float shadow = 0.55 + 0.45 * dot(normalize(p + 1e-4), L);
  col += halo * (0.13 + 0.2 * uHeat) * exp(-max(r - 1.0, 0.0) * (3.0 - uHeat)) * shadow * outside;

  // Hairline ripples spreading outward (faster when hot).
  float x = (r - 1.0) * 9.0 - t * 0.05 - uStir * 0.25 * uHeat;
  float dist = abs(x - floor(x + 0.5)) / 9.0 / css; // CSS px to the nearest ring
  float ring = 1.0 - smoothstep(0.0, 1.0, dist);
  float ringFade = exp(-max(r - 1.0, 0.0) * 0.95) * smoothstep(1.03, 1.12, r);
  col += vec3(0.62, 0.62, 0.70) * ring * (0.16 + 0.08 * uHeat) * ringFade;

  // Faint axes through the centre, like a technical drawing.
  float ax = abs(frag.y - uCenter.y) / uScale;
  float ay = abs(frag.x - uCenter.x) / uScale;
  float axes = max(1.0 - smoothstep(0.0, 1.0, ax), 1.0 - smoothstep(0.0, 1.0, ay));
  col += vec3(0.6) * axes * 0.06 * exp(-max(r - 1.0, 0.0) * 0.7) * smoothstep(1.04, 1.1, r);

  // A few stars.
  float cellS = 6.0 * uScale;
  vec2 cell = floor(frag / cellS);
  float h = hash(cell);
  if (h > 0.9955) {
    float dd = length(frag - (cell + 0.5) * cellS) / uScale;
    float tw = 0.5 + 0.5 * sin(t * 1.3 + h * 600.0);
    col += vec3(0.86, 0.87, 1.0) * (1.0 - smoothstep(0.0, 1.1, dd)) * tw * 0.5 * outside;
  }

  // ---- The bowl.
  if (r < 1.0 + 2.0 * px) {
    vec2 n = p / max(r, 1e-4);
    float wallIn = 0.84;

    // Ceramic, seen from above: inner wall lit on the far (lower right) side, bright lip.
    float wallLit = clamp(-dot(n, L), 0.0, 1.0);
    float wallT = smoothstep(wallIn, 0.97, r);
    vec3 bowl = vec3(0.10, 0.095, 0.10) + vec3(0.17, 0.16, 0.155) * wallLit * (0.35 + 0.65 * wallT);
    float lip = smoothstep(0.955, 0.982, r);
    bowl = mix(bowl, vec3(0.88, 0.86, 0.83) * (0.3 + 0.6 * (0.5 + 0.5 * dot(n, L))), lip);

    // Broth: stirred spectral bands.
    if (r < wallIn + 2.0 * px) {
      vec2 q = p / wallIn;
      float rq = length(q);
      q = rot(uStir + (1.0 - rq) * (1.1 + 1.4 * uHeat)) * q;
      vec2 w = vec2(fbm(q * 1.4 + vec2(0.0, t * 0.05)), fbm(q * 1.4 + vec2(4.1, -t * 0.04)));
      q += (w - 0.5) * (0.6 + 0.25 * uHeat);
      // Splash: a ring travelling out from where an ingredient landed.
      vec2 sp = p - uSplash.xy;
      float sd = length(sp);
      float age = uSplash.z;
      float fade = exp(-age * 2.4);
      float front = age * 0.55;
      float wave = sin((sd - front) * 42.0) * exp(-abs(sd - front) * 9.0) * fade;

      float band = dot(q, normalize(vec2(0.8, 0.6))) * 1.15 + 0.2 * fbm(q * 3.0) + uStir * 0.17 + wave * 0.06;
      vec3 c = spectrum(band);
      c *= 1.0 + wave * 0.5;
      c += vec3(1.0, 0.95, 0.88) * exp(-pow((sd - front) * 22.0, 2.0)) * fade * 0.55; // crown
      c += vec3(1.0) * exp(-sd * sd * 140.0) * exp(-age * 9.0) * 0.8;               // the plop
      c *= 0.5 + 0.5 * smoothstep(1.0, 0.5, rq);   // deeper toward the wall
      c *= smoothstep(1.0, 0.93, rq) * 0.6 + 0.4;  // meniscus shadow
      c *= 0.92 + 0.3 * uHeat;                     // glows when hot
      vec2 hl = p - vec2(-0.3, 0.34);
      c += vec3(1.0, 0.97, 0.92) * exp(-dot(hl, hl) * 9.0) * 0.32;

      // Halftone print screen, rotated 30 degrees.
      float cellH = 4.0 * uScale;
      vec2 hc = fract(rot(0.5236) * frag / cellH) - 0.5;
      float lum = dot(c, vec3(0.299, 0.587, 0.114));
      float rad = sqrt(clamp(lum * 1.3, 0.0, 1.0)) * 0.62;
      float aa = 1.0 / cellH;
      float dotMask = 1.0 - smoothstep(rad - aa, rad + aa, length(hc));
      vec3 broth = mix(c * 0.3, c * 1.12, dotMask);

      bowl = mix(broth, bowl, smoothstep(wallIn - px, wallIn + px, r));
    }

    col = mix(bowl, col, outside);
  }

  // Ordered dither: the ambient light around the bowl breaks into dot
  // patterns, on the same 3 CSS px screen as the page background.
  float bay = bayer8(floor(frag / (3.0 * uScale)));
  float amb = 0.035 + 0.3 * exp(-max(r - 1.0, 0.0) * 1.1);
  vec3 tint = mix(vec3(0.48, 0.36, 0.77), vec3(1.0, 0.54, 0.36), 0.5 + 0.5 * dot(normalize(p + 1e-4), vec2(-0.6, -0.8)));
  col += tint * step(bay, amb) * 0.12 * outside;

  // Film grain and a gentle vignette.
  col += (hash(frag + fract(t * 0.37) * 91.0) - 0.5) * 0.03;
  vec2 uv = frag / uRes - 0.5;
  col *= mix(0.72, 1.0, smoothstep(0.85, 0.25, length(uv * vec2(1.0, 1.2))));

  gl_FragColor = vec4(col, 1.0);
}
`;

const MAX_PIXELS = 2_400_000; // cap the drawing buffer on very large screens
const IDLE_FPS = 30;
const START = 9; // seconds into the animation for the first frame

export default function HeroArt({
  track,
  fallback,
}: {
  track: () => Disc | null;
  fallback: RefObject<HTMLElement | null>[];
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const trackRef = useRef(track);
  useEffect(() => {
    trackRef.current = track; // always read the latest positions without restarting WebGL
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const showFallback = () => fallback.forEach((r) => r.current?.classList.add("hero-disc-fallback"));

    const gl = canvas.getContext("webgl", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "low-power",
      // No real GPU (software rendering): skip the shader, show the CSS bowl.
      failIfMajorPerformanceCaveat: true,
    });
    if (!gl) return showFallback();

    // Compile without blocking the main thread where the browser allows it.
    const parallel = gl.getExtension("KHR_parallel_shader_compile");
    const program = gl.createProgram();
    const vs = gl.createShader(gl.VERTEX_SHADER);
    const fs = gl.createShader(gl.FRAGMENT_SHADER);
    if (!program || !vs || !fs) return showFallback();
    gl.shaderSource(vs, VERT);
    gl.shaderSource(fs, FRAG);
    gl.compileShader(vs);
    gl.compileShader(fs);
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);

    let cancelled = false;
    let pollRaf = 0;
    let stop: (() => void) | undefined;
    const whenLinked = () => {
      if (cancelled) return;
      if (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) {
        pollRaf = requestAnimationFrame(whenLinked);
        return;
      }
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return showFallback();
      stop = runShader(gl, program, canvas, () => trackRef.current(), showFallback);
    };
    whenLinked();
    return () => {
      cancelled = true;
      cancelAnimationFrame(pollRaf);
      stop?.();
    };
  }, [fallback]);

  return <canvas ref={canvasRef} aria-hidden="true" className="block h-full w-full" />;
}

/** Everything after the program is ready: buffers, uniforms, the render loop. Returns cleanup. */
function runShader(
  gl: WebGLRenderingContext,
  program: WebGLProgram,
  canvas: HTMLCanvasElement,
  getDisc: () => Disc | null,
  showFallback: () => void,
): () => void {
  gl.useProgram(program);

  // One triangle that covers the whole viewport.
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(program, "aPos");
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const u = {
    res: gl.getUniformLocation(program, "uRes"),
    center: gl.getUniformLocation(program, "uCenter"),
    radius: gl.getUniformLocation(program, "uRadius"),
    scale: gl.getUniformLocation(program, "uScale"),
    time: gl.getUniformLocation(program, "uTime"),
    stir: gl.getUniformLocation(program, "uStir"),
    heat: gl.getUniformLocation(program, "uHeat"),
    splash: gl.getUniformLocation(program, "uSplash"),
  };

  const animate = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let raf = 0;
  let last = 0;
  let lastScroll = -Infinity;
  let visible = true;
  let lost = false;
  let scale = 1;
  let stir = START * 0.07;
  let prevNow = performance.now();
  const t0 = prevNow;

  function layout() {
    const rect = canvas!.getBoundingClientRect();
    if (!rect.width || !rect.height) return false;
    scale = Math.min(window.devicePixelRatio || 1, 1.5);
    if (rect.width * rect.height * scale * scale > MAX_PIXELS) {
      scale = Math.sqrt(MAX_PIXELS / (rect.width * rect.height));
    }
    canvas!.width = Math.round(rect.width * scale);
    canvas!.height = Math.round(rect.height * scale);
    gl!.viewport(0, 0, canvas!.width, canvas!.height);
    gl!.uniform2f(u.res, canvas!.width, canvas!.height);
    gl!.uniform1f(u.scale, scale);
    return true;
  }

  function draw(now: number) {
    if (lost) return;
    const disc = getDisc();
    if (!disc) return;
    const rect = canvas!.getBoundingClientRect();
    const dt = Math.min(0.1, (now - prevNow) / 1000);
    prevNow = now;
    if (animate) stir += dt * (0.07 + 0.5 * disc.heat);
    gl!.uniform2f(u.center, (disc.x - rect.left) * scale, (rect.height - (disc.y - rect.top)) * scale);
    gl!.uniform1f(u.radius, disc.r * scale);
    gl!.uniform1f(u.heat, disc.heat);
    const sp = disc.splash;
    gl!.uniform3f(u.splash, sp?.x ?? 0, sp?.y ?? 0, sp ? sp.age : 99);
    gl!.uniform1f(u.stir, stir);
    gl!.uniform1f(u.time, START + (animate ? (now - t0) / 1000 : 0));
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);
  }

  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    if (!visible || document.hidden) return;
    const scrolling = now - lastScroll < 400;
    if (!scrolling && now - last < 1000 / IDLE_FPS) return; // full rate only while scrolling
    last = now;
    draw(now);
  }

  const redraw = () => {
    if (layout()) draw(performance.now());
  };
  const onScroll = () => {
    lastScroll = performance.now();
    if (!animate) {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame((now) => draw(now));
    }
  };
  const ro = new ResizeObserver(redraw);
  ro.observe(canvas);
  const io = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
  });
  io.observe(canvas);
  window.addEventListener("scroll", onScroll, { passive: true });

  const onLost = (e: Event) => {
    e.preventDefault();
    lost = true;
    cancelAnimationFrame(raf);
    showFallback();
  };
  canvas.addEventListener("webglcontextlost", onLost);

  redraw();
  if (animate) raf = requestAnimationFrame(frame);

  return () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
    io.disconnect();
    window.removeEventListener("scroll", onScroll);
    canvas.removeEventListener("webglcontextlost", onLost);
  };
}
