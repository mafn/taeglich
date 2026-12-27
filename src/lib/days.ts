import fs from "node:fs";
import path from "node:path";
import type { DayMeta } from "../types";

export interface PublishedDay extends DayMeta {
  date: string;
}

const metas = import.meta.glob("../days/*/meta.ts", { eager: true });
const daysDir = path.join(process.cwd(), "src", "days");

export function getTodayString(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

/**
 * Returns all non-draft days that have an Artifact.astro file without
 * importing Artifact.astro modules (preventing Astro/Vite from bundling
 * every artifact's CSS into pages that only list metadata).
 */
export function getAllShippedDays(): PublishedDay[] {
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
 * Returns shipped days up to the current build date (falling back to all
 * shipped days if every artifact is scheduled in the future).
 */
export function getPublishedDays(now = new Date()): PublishedDay[] {
  const all = getAllShippedDays();
  const todayStr = getTodayString(now);
  const released = all.filter((day) => day.date <= todayStr);
  return released.length > 0 ? released : all;
}
