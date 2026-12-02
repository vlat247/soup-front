// Normalized shapes of site.json. Every optional field is either a real,
// non-empty value or `undefined` — never null, "" or [].

export type KnownStatus = "released" | "beta" | "in_development" | "archived";

export interface Link {
  kind: string;
  label: string;
  url: string; // already checked: http, https or mailto only
}

export interface Highlight {
  value: string;
  label?: string;
}

export interface Feature {
  title?: string;
  text?: string;
}

export interface Company {
  name: string;
  tagline?: string;
  about?: string[]; // paragraphs
  email?: string;
  emailUrl?: string; // mailto: link, only if the address is valid
  links?: Link[];
}

export interface Project {
  id: string;
  name: string;
  status: string; // KnownStatus or any unknown value, shown as given
  tagline?: string;
  summary?: string;
  description?: string[]; // paragraphs
  audience?: string;
  statusNote?: string;
  category?: string;
  tags?: string[];
  license?: string;
  install?: string;
  links?: Link[];
  highlights?: Highlight[];
  features?: Feature[];
  image?: string; // resolved relative to site.json
  parent?: string;
  featured: boolean;
  updated?: string;
}

export interface Site {
  company: Company;
  projects: Project[];
}
