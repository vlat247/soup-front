import type { Project } from "./types";

// Projects are grouped by status on the home page, so the status is read from
// where a project sits rather than from a badge. Group titles are interface
// wording; unknown status values are shown exactly as given (brief, 2.1).

export interface StatusGroup {
  key: string;
  title: string;
  note?: string;
  rank: number; // usable first
}

const KNOWN: Record<string, Omit<StatusGroup, "key">> = {
  released: { title: "Available now", note: "Released. Install it and use it today.", rank: 0 },
  beta: { title: "In beta", note: "Usable, but still changing.", rank: 1 },
  in_development: { title: "In development", note: "Being built. Not available yet.", rank: 2 },
  archived: { title: "Archived", note: "No longer developed.", rank: 4 },
};

export function statusGroup(status: string): StatusGroup {
  const known = KNOWN[status];
  return known ? { key: status, ...known } : { key: status, title: status, rank: 3 };
}

const byFeaturedThenName = (a: Project, b: Project) =>
  Number(b.featured) - Number(a.featured) || a.name.localeCompare(b.name);

/** Projects grouped by status, usable groups first. */
export function groupProjects(projects: Project[]): { group: StatusGroup; projects: Project[] }[] {
  const groups = new Map<string, Project[]>();
  for (const p of projects) {
    const list = groups.get(p.status) ?? [];
    list.push(p);
    groups.set(p.status, list);
  }
  return [...groups.entries()]
    .map(([status, list]) => ({ group: statusGroup(status), projects: list.sort(byFeaturedThenName) }))
    .sort((a, b) => a.group.rank - b.group.rank || a.group.key.localeCompare(b.group.key));
}

/** Flat list in the same order as the groups. */
export function sortProjects(projects: Project[]): Project[] {
  return groupProjects(projects).flatMap((g) => g.projects);
}
