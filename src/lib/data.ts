import type { Company, Feature, Highlight, Link, Project, Site } from "./types";

// site.json lives next to index.html and is replaced by the jury before
// the page opens, so it is always fetched at runtime with a relative path.
export const SITE_URL = "./site.json";

export async function loadSite(): Promise<Site> {
  const res = await fetch(SITE_URL, { cache: "no-store" });
  if (!res.ok) throw new Error(`site.json: HTTP ${res.status}`);
  return normalizeSite(await res.json());
}

/* ---------- primitives: missing, null, "" and [] all become undefined ---------- */

type Raw = Record<string, unknown>;

const isObj = (v: unknown): v is Raw =>
  typeof v === "object" && v !== null && !Array.isArray(v);

function str(v: unknown): string | undefined {
  if (typeof v === "number") return String(v);
  if (typeof v !== "string") return undefined;
  const t = v.trim();
  return t ? t : undefined;
}

function list<T>(v: unknown, map: (x: unknown) => T | undefined): T[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const out = v.map(map).filter((x): x is T => x !== undefined);
  return out.length ? out : undefined;
}

function paragraphs(v: unknown): string[] | undefined {
  const s = str(v);
  if (!s) return undefined;
  const parts = s.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  return parts.length ? parts : undefined;
}

/** Only http, https and mailto links are allowed; anything else is dropped. */
export function safeUrl(v: unknown): string | undefined {
  const s = str(v);
  if (!s) return undefined;
  try {
    const u = new URL(s);
    return ["http:", "https:", "mailto:"].includes(u.protocol) ? u.href : undefined;
  } catch {
    return undefined;
  }
}

/** Image paths are relative to site.json; only same-origin or http(s) URLs. */
function imageUrl(v: unknown): string | undefined {
  const s = str(v);
  if (!s) return undefined;
  try {
    const base = new URL(SITE_URL, window.location.href);
    const u = new URL(s, base);
    return u.protocol === "http:" || u.protocol === "https:" ? u.href : undefined;
  } catch {
    return undefined;
  }
}

/* ---------- records ---------- */

function link(v: unknown): Link | undefined {
  if (!isObj(v)) return undefined;
  const url = safeUrl(v.url);
  if (!url) return undefined;
  return { kind: str(v.kind) ?? "link", label: str(v.label) ?? url, url };
}

function highlight(v: unknown): Highlight | undefined {
  if (!isObj(v)) return undefined;
  const value = str(v.value);
  return value ? { value, label: str(v.label) } : undefined;
}

function feature(v: unknown): Feature | undefined {
  if (!isObj(v)) return undefined;
  const f = { title: str(v.title), text: str(v.text) };
  return f.title || f.text ? f : undefined;
}

function company(v: unknown): Company {
  const c = isObj(v) ? v : {};
  const contact = isObj(c.contact) ? c.contact : {};
  const email = str(contact.email);
  return {
    name: str(c.name) ?? "",
    tagline: str(c.tagline),
    about: paragraphs(c.about),
    email,
    emailUrl: email ? safeUrl(`mailto:${email}`) : undefined,
    links: list(c.links, link),
  };
}

function project(v: unknown): Project | undefined {
  if (!isObj(v)) return undefined;
  const id = str(v.id);
  const name = str(v.name);
  if (!id || !name) return undefined;
  return {
    id,
    name,
    status: str(v.status) ?? "unknown",
    tagline: str(v.tagline),
    summary: str(v.summary),
    description: paragraphs(v.description),
    audience: str(v.audience),
    statusNote: str(v.status_note),
    category: str(v.category),
    tags: list(v.tags, str),
    license: str(v.license),
    install: str(v.install),
    links: list(v.links, link),
    highlights: list(v.highlights, highlight),
    features: list(v.features, feature),
    image: imageUrl(v.image),
    parent: str(v.parent),
    featured: v.featured === true,
    updated: str(v.updated),
  };
}

export function normalizeSite(raw: unknown): Site {
  const r = isObj(raw) ? raw : {};
  return {
    company: company(r.company),
    projects: list(r.projects, project) ?? [],
  };
}
