"use client";

import type { ReactNode } from "react";
import type { Company, Link } from "@/lib/types";
import DotWordmark from "./DotWordmark";
import { DataLink, goToSection } from "./ui";

/* The site chrome shared by every page: the floating pill header and the
   dot-matrix footer. */

/* ---------- header ---------- */

/** Floating pill navigation, centred at the top of the screen. */
export function Header({ name, primaryLink, hasAbout }: { name: string; primaryLink?: Link; hasAbout: boolean }) {
  return (
    <header className="pointer-events-none fixed inset-x-0 top-3 z-40 flex justify-center px-3">
      <nav
        aria-label="Main"
        className="pointer-events-auto flex max-w-full items-center gap-1 rounded-full border border-line-strong bg-ink/75 p-1 pl-4 text-sm shadow-[0_8px_30px_rgb(0_0_0/0.4)] backdrop-blur-md"
      >
        <a href="#/" title={name} className="flex min-w-0 items-center gap-2 pr-2 font-medium">
          <BrandMark name={name} className="size-5 shrink-0" />
          <span dir="auto" className="max-w-[7rem] truncate sm:max-w-[14rem]">
            {name}
          </span>
        </a>
        <span aria-hidden="true" className="mx-1 h-4 w-px bg-line-strong" />
        <SectionLink id="projects" className="rounded-full px-3 py-1.5 text-muted">
          Projects
        </SectionLink>
        {hasAbout && (
          <SectionLink id="about" className="hidden rounded-full px-3 py-1.5 text-muted sm:inline">
            About
          </SectionLink>
        )}
        {primaryLink && (
          <DataLink
            link={primaryLink}
            className="ml-1 shrink-0 rounded-full bg-accent px-4 py-1.5 font-medium text-ink transition-colors hover:bg-[#ff9470]"
          />
        )}
      </nav>
    </header>
  );
}

/**
 * The mark: the company's initial on an accent tile. The data has no logo, so
 * the mark is made from the name and fits any company.
 */
export function BrandMark({ name, className = "" }: { name: string; className?: string }) {
  const initial = name.match(/[\p{L}\p{N}]/u)?.[0]?.toLocaleUpperCase() ?? "";
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className={className}>
      <rect width="40" height="40" rx="9" className="fill-accent" />
      {initial && (
        <text
          x="20"
          y="21"
          textAnchor="middle"
          dominantBaseline="central"
          fontSize="25"
          fontWeight="600"
          className="fill-ink"
        >
          {initial}
        </text>
      )}
    </svg>
  );
}

/** Link to a section of the home page; from a project page it goes home first. */
export function SectionLink({ id, className = "", children }: { id: string; className?: string; children: ReactNode }) {
  return (
    <a
      href="#/"
      onClick={(e) => {
        e.preventDefault();
        goToSection(id);
      }}
      className={`transition-colors hover:text-fg ${className}`}
    >
      {children}
    </a>
  );
}


/* ---------- footer ---------- */

/**
 * Footer, after the current trysoup.dev: the company name as a dot matrix on
 * a faint grid with a warm glow, then a compact row of who/what/links and a
 * back-to-top button. Everything comes from the data.
 */
export function Footer({ company }: { company: Company }) {
  const about = company.about ?? [];
  const madeBy = about.length > 1 ? about[about.length - 1] : undefined; // e.g. "made by … corporation"
  const year = new Date().getFullYear();
  return (
    <footer className="footer-grid relative overflow-hidden border-t border-line">
      <div className="mx-auto max-w-7xl px-5 pt-16 pb-6 sm:px-8 sm:pt-24">
        <DotWordmark text={company.name} />
      </div>
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="flex flex-col gap-10 border-t border-line py-10 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex min-w-0 gap-4">
            <BrandMark name={company.name} className="size-10 shrink-0" />
            <div className="min-w-0 space-y-2 text-[0.95rem] leading-relaxed text-muted">
              {company.tagline && (
                <p dir="auto" className="text-fg/85 wrap-anywhere">
                  {company.tagline}
                </p>
              )}
              {madeBy && (
                <p dir="auto" className="max-w-2xl wrap-anywhere">
                  {madeBy}
                </p>
              )}
              <p dir="auto" className="wrap-anywhere">
                © {year} {company.name}
              </p>
              {(company.links || company.email) && (
                <ul className="flex flex-wrap gap-x-5 gap-y-2 pt-2 font-mono text-[0.8125rem]">
                  {company.links?.map((l, i) => (
                    <li key={`${l.url}-${i}`}>
                      <DataLink
                        link={l}
                        className="text-muted underline decoration-line-strong underline-offset-4 transition-colors hover:text-fg hover:decoration-fg"
                      />
                    </li>
                  ))}
                  {company.email && (
                    <li>
                      <EmailLink
                        company={company}
                        className="text-muted underline decoration-line-strong underline-offset-4 wrap-anywhere transition-colors hover:text-fg hover:decoration-fg"
                      />
                    </li>
                  )}
                </ul>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0 })}
            aria-label="Back to top"
            className="grid size-14 shrink-0 place-items-center border border-line-strong text-lg text-fg transition-colors hover:border-fg hover:bg-ink-2"
          >
            <span aria-hidden="true">↑</span>
          </button>
        </div>
      </div>
    </footer>
  );
}

/** The contact address: a mailto link when valid, otherwise plain text. */
export function EmailLink({ company, className }: { company: Company; className?: string }) {
  if (!company.email) return null;
  if (!company.emailUrl)
    return (
      <span dir="auto" className={className}>
        {company.email}
      </span>
    );
  return <DataLink link={{ kind: "email", label: company.email, url: company.emailUrl }} className={className} />;
}
