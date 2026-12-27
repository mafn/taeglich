import type { APIRoute } from "astro";
import { getPublishedDays } from "../lib/days";
import { REPO_URL, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "../lib/site";

export const GET: APIRoute = () => {
  const days = getPublishedDays();

  const lines = [
    `# ${SITE_NAME} (${SITE_URL})`,
    "",
    `> ${SITE_DESCRIPTION}`,
    "",
    "## Key Pages",
    "",
    `- [Home](${SITE_URL}/): Overview of taeglich, latest artifact spotlight, and recent releases.`,
    `- [Archive](${SITE_URL}/archive/): Chronological list of all ${days.length} shipped daily artifacts.`,
    `- [About](${SITE_URL}/about/): Project philosophy, principles, and background.`,
    `- [Täglich Doppelkopf](${SITE_URL}/doppelkopf/): Evolving, free, local-only browser Doppelkopf card game against bots (no registration, no tracking).`,
    `  - [Classic Mode](${SITE_URL}/doppelkopf/classic/): Standard table with suit symbols and lead hints.`,
    `  - [Tournament Mode](${SITE_URL}/doppelkopf/tournament/): Brutalist bracket interface for veteran players.`,
    `  - [Oblivious Mode](${SITE_URL}/doppelkopf/oblivious/): High-contrast minimal table based on the Feb 16 artifact.`,
    `- [RSS Feed](${SITE_URL}/rss.xml): Feed of shipped daily artifacts.`,
    `- [Source Repository](${REPO_URL}): Public source code for taeglich.`,
    "",
    "## Daily Artifacts",
    "",
    ...days.map((day) => {
      const desc = day.description ? `: ${day.description}` : "";
      const tags =
        day.tags && day.tags.length > 0 ? ` [${day.tags.join(", ")}]` : "";
      return `- [${day.date} — ${day.title}](${SITE_URL}/d/${day.date}/)${desc}${tags}`;
    }),
    "",
  ];

  return new Response(lines.join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
