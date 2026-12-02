import type { Highlight, Project } from "./types";

/** First sentence of a text, for short previews. Falls back to the whole text. */
export function firstSentence(text: string): string {
  const m = text.match(/^[\s\S]+?[.!?。！？](?=\s|$)/u);
  return (m ? m[0] : text).trim();
}

/** True when a name ends in a letter or digit, so a full stop can follow it. */
export function endsInWord(text: string): boolean {
  return /[0-9A-Za-zÀ-ɏЀ-ӿ]$/.test(text);
}

/** "2026-11-28" → Date, only for real YYYY-MM-DD dates. */
export function parseDate(value?: string): Date | undefined {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const d = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

export function formatMonth(d: Date): string {
  return new Intl.DateTimeFormat("en", { month: "short", year: "numeric", timeZone: "UTC" }).format(d);
}

export function formatDay(d: Date): string {
  return new Intl.DateTimeFormat("en", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(d);
}

/** The most recent `updated` date across projects, if any. */
export function latestUpdate(projects: Project[]): Date | undefined {
  let latest: Date | undefined;
  for (const p of projects) {
    const d = parseDate(p.updated);
    if (d && (!latest || d > latest)) latest = d;
  }
  return latest;
}

/** Up to `limit` highlights, taken in turn from each project (in the given order). */
export function pickHighlights(
  projects: Project[],
  limit: number,
): { highlight: Highlight; project: Project }[] {
  const out: { highlight: Highlight; project: Project }[] = [];
  const withHighlights = projects.filter((p) => p.highlights);
  for (let round = 0; out.length < limit; round++) {
    let added = false;
    for (const p of withHighlights) {
      const h = p.highlights![round];
      if (!h) continue;
      out.push({ highlight: h, project: p });
      added = true;
      if (out.length === limit) break;
    }
    if (!added) break;
  }
  return out;
}

/** Tailwind size classes for display text, smaller as the text gets longer. */
export function displaySize(text: string, sizes: [string, string, string]): string {
  const n = [...text].length;
  return n <= 9 ? sizes[0] : n <= 18 ? sizes[1] : sizes[2];
}
