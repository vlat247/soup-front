"use client";

import { useEffect, useState } from "react";
import { loadSite } from "@/lib/data";
import type { Site } from "@/lib/types";
import { useHashRoute } from "@/lib/useHashRoute";
import Home from "./Home";
import { StatusText } from "./ui";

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

  // Keep the tab title in sync with the data and the current view.
  useEffect(() => {
    if (state.kind !== "ready") return;
    const { company, projects } = state.site;
    const project =
      route.name === "project" ? projects.find((p) => p.id === route.id) : undefined;
    document.title = project ? `${project.name} — ${company.name}` : company.name;
  }, [state, route]);

  // Start each view at the top.
  const routeKey = route.name === "project" ? route.id : "home";
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [routeKey]);

  if (state.kind === "loading")
    return (
      <p role="status" className="p-8 font-mono text-sm text-muted">
        Loading…
      </p>
    );
  if (state.kind === "error")
    return (
      <p role="alert" className="p-8 font-mono text-sm text-muted">
        Could not load the site data. {state.message}
      </p>
    );

  const { site } = state;

  if (route.name === "project") {
    // Placeholder — the full project page is the next step.
    const p = site.projects.find((x) => x.id === route.id);
    return (
      <main className="mx-auto max-w-3xl px-5 py-16 sm:px-8">
        <a href="#/" className="font-mono text-sm text-muted hover:text-fg">
          ← All projects
        </a>
        {p ? (
          <>
            <div className="mt-8">
              <StatusText status={p.status} note={p.statusNote} />
            </div>
            <h1 dir="auto" className="mt-4 text-4xl font-semibold tracking-tight wrap-anywhere">
              {p.name}
            </h1>
            {p.summary && (
              <p dir="auto" className="mt-4 text-lg text-fg/85 wrap-anywhere">
                {p.summary}
              </p>
            )}
          </>
        ) : (
          <p className="mt-8">Project not found.</p>
        )}
      </main>
    );
  }

  return <Home site={site} />;
}
