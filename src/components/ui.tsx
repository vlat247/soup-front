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

/** A link from data. URLs are already restricted to http(s)/mailto by the loader. */
export function DataLink({
  link,
  className = "",
  children,
  arrow = true,
}: {
  link: Link;
  className?: string;
  children?: ReactNode;
  arrow?: boolean; // the ↗ after external links; off when the caller draws its own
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
      {external && arrow && (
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

// A home section asked for from another page, scrolled to once home renders.
let pendingSection: string | null = null;

/** Scroll to a section of the home page, going home first if needed (without a path route). */
export function goToSection(id: string) {
  if (document.getElementById(id)) return scrollToId(id);
  pendingSection = id;
  window.location.hash = "#/";
}

/** Called after a route change: scroll to the section asked for, if any. */
export function consumePendingSection(): boolean {
  if (!pendingSection) return false;
  const id = pendingSection;
  pendingSection = null;
  requestAnimationFrame(() => scrollToId(id));
  return true;
}

/** A shell command with a copy button, like a terminal line. */
export function CopyCommand({ command, className = "" }: { command: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false); // clipboard blocked: the command can still be selected
    }
  };
  return (
    <div className={`flex min-w-0 items-stretch border border-line-strong bg-ink/80 font-mono text-sm ${className}`}>
      <code dir="ltr" className="flex min-w-0 flex-1 items-start gap-2.5 px-4 py-3 select-all">
        <span aria-hidden="true" className="text-accent">
          $
        </span>
        <span className="min-w-0 wrap-anywhere">{command}</span>
      </code>
      <button
        type="button"
        onClick={copy}
        aria-label={copied ? "Copied" : "Copy command"}
        className="shrink-0 border-l border-line-strong px-4 text-xs text-muted transition-colors hover:bg-ink-2 hover:text-fg"
      >
        <span aria-hidden="true">{copied ? "copied" : "copy"}</span>
      </button>
      <span role="status" className="sr-only">
        {copied ? "Command copied" : ""}
      </span>
    </div>
  );
}
