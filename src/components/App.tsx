"use client";

import { useEffect, useState } from "react";
import { loadSite } from "@/lib/data";
import type { Site } from "@/lib/types";
import { projectHref, useHashRoute } from "@/lib/useHashRoute";

type State =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; site: Site };

export default function App() {
  const [state, setState] = useState<State>({ kind: "loading" });
  const route = useHashRoute();

  useEffect(() => {
    loadSite()
      .then((site) => setState({ kind: "ready", site }))
      .catch((e: unknown) =>
        setState({ kind: "error", message: e instanceof Error ? e.message : String(e) }),
      );
  }, []);

  useEffect(() => {
    if (state.kind === "ready") document.title = state.site.company.name;
  }, [state]);

  if (state.kind === "loading") return <p className="p-8">Loading…</p>;
  if (state.kind === "error")
    return <p className="p-8">Could not load the site data. {state.message}</p>;

  const { company, projects } = state.site;

  // Placeholder views — the real home and project pages get built on top of this.
  if (route.name === "project") {
    const p = projects.find((x) => x.id === route.id);
    return (
      <main className="mx-auto max-w-3xl p-8">
        <a href="#/" className="underline">
          All projects
        </a>
        {p ? (
          <>
            <h1 className="mt-4 text-3xl font-semibold break-words">{p.name}</h1>
            {p.summary && <p className="mt-2 break-words">{p.summary}</p>}
          </>
        ) : (
          <p className="mt-4">Project not found.</p>
        )}
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-3xl p-8">
      <h1 className="text-4xl font-semibold break-words">{company.name}</h1>
      {company.tagline && <p className="mt-2 break-words">{company.tagline}</p>}
      <ul className="mt-8 space-y-2">
        {projects.map((p) => (
          <li key={p.id}>
            <a href={projectHref(p.id)} className="underline break-words">
              {p.name}
            </a>{" "}
            <span className="text-sm opacity-70">({p.status})</span>
          </li>
        ))}
      </ul>
    </main>
  );
}
