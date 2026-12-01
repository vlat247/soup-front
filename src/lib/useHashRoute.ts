"use client";

import { useSyncExternalStore } from "react";

// Hash routes: "#/" → home, "#/projects/<id>" → project page.
// The jury's static server has no rewrites, so path routes would 404.

export type Route = { name: "home" } | { name: "project"; id: string };

function parse(hash: string): Route {
  const m = hash.match(/^#\/projects\/([^/?#]+)\/?$/);
  if (m) return { name: "project", id: decodeURIComponent(m[1]) };
  return { name: "home" };
}

const subscribe = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};

export function useHashRoute(): Route {
  const hash = useSyncExternalStore(
    subscribe,
    () => window.location.hash,
    () => "",
  );
  return parse(hash);
}

export const projectHref = (id: string) => `#/projects/${encodeURIComponent(id)}`;
