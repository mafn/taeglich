import fs from "node:fs";
import path from "node:path";
import type { DayMeta } from "../types";

export interface ShippedDay extends DayMeta {
  date: string;
}

const metas = import.meta.glob("../days/*/meta.ts", { eager: true });
const daysDir = path.join(process.cwd(), "src", "days");

export function getTodayString(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export function filterReleasedDays<T extends { date: string }>(
  days: T[],
  todayStr: string,
): T[] {
  return days.filter((day) => day.date <= todayStr);
}

/**
 * Returns all non-draft days that have an Artifact.astro file without
 * importing Artifact.astro modules (preventing Astro/Vite from bundling
 * every artifact's CSS into pages that only list metadata).
 *
 * Includes pre-staged future dates so client-side `/today/` resolution can
 * unlock a prepared artifact on the visitor's local date without a rebuild.
 */
export function getShippedDays(): ShippedDay[] {
  return Object.keys(metas)
    .map((metaPath) => {
      const date = metaPath.split("/").at(-2)!;
      const metaModule = metas[metaPath] as { default: DayMeta };
      return {
        date,
        ...metaModule.default,
      };
    })
    .filter((day) =>
      fs.existsSync(path.join(daysDir, day.date, "Artifact.astro")),
    )
    .filter((day) => !day.draft)
    .sort((a, b) => b.date.localeCompare(a.date));
}

/**
 * Returns only shipped days whose date is on or before the build date.
 * Used for public discovery lists (homepage, archive, RSS, sitemap).
 */
export function getReleasedDays(now = new Date()): ShippedDay[] {
  return filterReleasedDays(getShippedDays(), getTodayString(now));
}
