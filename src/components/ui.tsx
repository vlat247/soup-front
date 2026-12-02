"use client";

import { useState, type ReactNode } from "react";
import { statusGroup } from "@/lib/status";
import type { Link } from "@/lib/types";

/* Small shared building blocks. */

/** Status as plain mono text, e.g. "In beta · Linux pilot". */
export function StatusText({ status, note }: { status: string; note?: string }) {
  return (
    <p dir="auto" className="font-mono text-xs uppercase tracking-wider text-muted wrap-anywhere">
      <span className="text-fg">{statusGroup(status).title}</span>
      {note && <span className="normal-case tracking-normal"> · {note}</span>}
    </p>
  );
}

/** Label in the mono "spec sheet" style used across the page. */
export function Eyebrow({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <p className={`font-mono text-xs uppercase tracking-[0.2em] text-faint ${className}`}>
      {children}
    </p>
  );
}

/** A link from data. URLs are already restricted to http(s)/mailto by the loader. */
export function DataLink({
  link,
  className = "",
  children,
}: {
  link: Link;
  className?: string;
  children?: ReactNode;
}) {
  const external = !link.url.startsWith("mailto:");
  return (
    <a
      href={link.url}
      className={className}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      {children ?? (
        <span dir="auto" className="wrap-anywhere">
          {link.label}
        </span>
      )}
      {external && (
        <span aria-hidden="true" className="ml-1 inline-block">
          ↗
        </span>
      )}
      {external && <span className="sr-only"> (opens in a new tab)</span>}
    </a>
  );
}

/** Image from data; the file may be missing, in which case nothing renders. */
export function DataImage({ src, className = "" }: { src: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- static export, paths come from data
    <img
      src={src}
      alt=""
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function scrollToId(id: string) {
  document.getElementById(id)?.scrollIntoView({ block: "start" });
}
