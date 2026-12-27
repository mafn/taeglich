import { PUBLIC_IMPRINT_NAME } from "astro:env/client";

export const SITE_NAME = "taeglich";
export const SITE_DOMAIN = "taegli.ch";
export const SITE_URL = "https://taegli.ch";
export const SITE_TAGLINE =
  "Daily digital artifacts. One per day. Frozen in time.";
export const SITE_DESCRIPTION =
  "taeglich (taegli.ch) is a daily practice of shipping small, finished web artifacts — browser games, puzzles, terminal toys, and interactive experiments, frozen in time.";
export const DEFAULT_OG_IMAGE = "/og-default.png";
export const DEFAULT_OG_IMAGE_ALT =
  "taeglich (taegli.ch) — Daily digital artifacts. One per day. Frozen in time.";
export const REPO_URL = "https://github.com/mafn/taeglich";

export const WEBSITE_ID = `${SITE_URL}/#website`;
export const AUTHOR_ID = `${SITE_URL}/#author`;

/**
 * Ensures canonical paths use trailing slashes consistently (matching static
 * directory output and sitemap URLs), while leaving file paths untouched.
 */
export function normalizePath(pathname: string): string {
  if (!pathname || pathname === "/") return "/";
  const clean = pathname.startsWith("/") ? pathname : `/${pathname}`;
  const lastSegment = clean.split("/").at(-1) ?? "";
  if (lastSegment.includes(".")) return clean;
  return clean.endsWith("/") ? clean : `${clean}/`;
}

export function toCanonicalUrl(pathname: string, site?: URL): URL {
  const base = site ?? new URL(SITE_URL);
  return new URL(normalizePath(pathname), base);
}

/**
 * Formats page titles with a consistent brand suffix unless the title
 * already mentions taeglich / täglich.
 */
export function formatTitle(title?: string): string {
  if (!title) return `${SITE_NAME} — Daily Digital Artifacts`;
  if (/t(ae|ä)glich/i.test(title)) return title;
  return `${title} — ${SITE_NAME}`;
}

export function getAuthorEntity() {
  return {
    "@type": "Person",
    "@id": AUTHOR_ID,
    name: PUBLIC_IMPRINT_NAME,
    sameAs: [REPO_URL],
  };
}

export function getWebsiteEntity() {
  return {
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    name: SITE_NAME,
    alternateName: [SITE_DOMAIN, "Täglich"],
    url: `${SITE_URL}/`,
    description: SITE_DESCRIPTION,
    inLanguage: "en",
    author: { "@id": AUTHOR_ID },
  };
}
