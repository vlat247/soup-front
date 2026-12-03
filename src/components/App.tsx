"use client";

import { useEffect, useState } from "react";
import { loadSite } from "@/lib/data";
import type { Site } from "@/lib/types";
import { useHashRoute } from "@/lib/useHashRoute";
import DitherBackground from "./DitherBackground";
import Home from "./Home";
import ProjectPage from "./ProjectPage";
import { Footer, Header } from "./SiteChrome";
import { consumePendingSection } from "./ui";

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

  // Start each view at the top — or at the home section a link asked for.
  const routeKey = route.name === "project" ? route.id : "home";
  useEffect(() => {
    if (!consumePendingSection()) window.scrollTo(0, 0);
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
  const { company } = site;
  const primaryLink = company.links?.find((l) => l.kind === "github") ?? company.links?.[0];

  return (
    <>
      <DitherBackground />
      <Header name={company.name} primaryLink={primaryLink} hasAbout={Boolean(company.about || company.email)} />
      {route.name === "project" ? <ProjectPage site={site} id={route.id} /> : <Home site={site} />}
      <Footer company={company} />
    </>
  );
}
