"use client";

import { useEffect, useRef, type RefObject } from "react";

/**
 * Hero artwork: a bowl of soup seen from above, drawn by a WebGL fragment
 * shader. The broth is a slowly stirred spectral gradient printed through a
 * halftone screen; hairline ripples spread around the bowl on a dark field
 * with faint axes, a few stars and film grain.
 *
 * The canvas covers the whole hero. The bowl is drawn where the `disc`
 * element sits in the layout, so HTML callouts placed inside that element
 * always line up with it. Decorative only (aria-hidden).
 *
 * Performance: one full-screen triangle per frame on the GPU, ~30 fps,
 * paused off-screen and in background tabs; one still frame under
 * prefers-reduced-motion. Without WebGL the disc element gets a CSS
 * gradient instead (class `hero-disc-fallback`).
 */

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

  // Spectral halo around the bowl, softer on the shadow side.
  float ang = atan(p.y, p.x);
  vec3 halo = spectrum(ang / 6.28318 + t * 0.012 + 0.3);
  float shadow = 0.55 + 0.45 * dot(normalize(p + 1e-4), L);
  col += halo * 0.13 * exp(-max(r - 1.0, 0.0) * 3.0) * shadow * outside;

  // Hairline ripples spreading outward.
  float x = (r - 1.0) * 9.0 - t * 0.05;
  float dist = abs(x - floor(x + 0.5)) / 9.0 / css; // CSS px to the nearest ring
  float ring = 1.0 - smoothstep(0.0, 1.0, dist);
  float ringFade = exp(-max(r - 1.0, 0.0) * 0.95) * smoothstep(1.03, 1.12, r);
  col += vec3(0.62, 0.62, 0.70) * ring * 0.16 * ringFade;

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
      q = rot(t * 0.07 + (1.0 - rq) * 1.1) * q;
      vec2 w = vec2(fbm(q * 1.4 + vec2(0.0, t * 0.05)), fbm(q * 1.4 + vec2(4.1, -t * 0.04)));
      q += (w - 0.5) * 0.6;
      float band = dot(q, normalize(vec2(0.8, 0.6))) * 1.15 + 0.2 * fbm(q * 3.0) + t * 0.012;
      vec3 c = spectrum(band);
      c *= 0.5 + 0.5 * smoothstep(1.0, 0.5, rq);   // deeper toward the wall
      c *= smoothstep(1.0, 0.93, rq) * 0.6 + 0.4;  // meniscus shadow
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

  // Film grain and a gentle vignette.
  col += (hash(frag + fract(t * 0.37) * 91.0) - 0.5) * 0.03;
  vec2 uv = frag / uRes - 0.5;
  col *= mix(0.72, 1.0, smoothstep(0.85, 0.25, length(uv * vec2(1.0, 1.2))));

  gl_FragColor = vec4(col, 1.0);
}
`;

function compile(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

const MAX_PIXELS = 2_400_000; // cap the drawing buffer on very large screens
const FPS = 30;
const START = 9; // seconds into the animation for the first frame

export default function HeroArt({ discRef }: { discRef: RefObject<HTMLElement | null> }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const disc = discRef.current;
    if (!canvas || !disc) return;

    const fallback = () => disc.classList.add("hero-disc-fallback");

    const gl = canvas.getContext("webgl", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "low-power",
    });
    if (!gl) return fallback();

    const vs = compile(gl, gl.VERTEX_SHADER, VERT);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    const program = gl.createProgram();
    if (!vs || !fs || !program) return fallback();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return fallback();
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
    };

    const animate = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let last = 0;
    let visible = true;
    let lost = false;
    const t0 = performance.now();

    function layout() {
      const rect = canvas!.getBoundingClientRect();
      if (!rect.width || !rect.height) return false;
      let scale = Math.min(window.devicePixelRatio || 1, 1.5);
      if (rect.width * rect.height * scale * scale > MAX_PIXELS) {
        scale = Math.sqrt(MAX_PIXELS / (rect.width * rect.height));
      }
      canvas!.width = Math.round(rect.width * scale);
      canvas!.height = Math.round(rect.height * scale);
      gl!.viewport(0, 0, canvas!.width, canvas!.height);

      const d = disc!.getBoundingClientRect();
      const cx = d.left - rect.left + d.width / 2;
      const cy = d.top - rect.top + d.height / 2;
      gl!.uniform2f(u.res, canvas!.width, canvas!.height);
      gl!.uniform2f(u.center, cx * scale, (rect.height - cy) * scale);
      gl!.uniform1f(u.radius, (d.width / 2) * scale);
      gl!.uniform1f(u.scale, scale);
      return true;
    }

    function draw(now: number) {
      if (lost) return;
      const t = START + (animate ? (now - t0) / 1000 : 0);
      gl!.uniform1f(u.time, t);
      gl!.drawArrays(gl!.TRIANGLES, 0, 3);
    }

    function frame(now: number) {
      raf = requestAnimationFrame(frame);
      if (!visible || document.hidden || now - last < 1000 / FPS) return;
      last = now;
      draw(now);
    }

    const relayout = () => {
      if (layout()) draw(performance.now());
    };
    const ro = new ResizeObserver(relayout);
    ro.observe(canvas);
    ro.observe(disc);
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    io.observe(canvas);

    const onLost = (e: Event) => {
      e.preventDefault();
      lost = true;
      cancelAnimationFrame(raf);
      fallback();
    };
    canvas.addEventListener("webglcontextlost", onLost);

    relayout();
    if (animate) raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      canvas.removeEventListener("webglcontextlost", onLost);
    };
  }, [discRef]);

  return <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 -z-10 block h-full w-full" />;
}
