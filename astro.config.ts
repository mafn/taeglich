// @ts-check
import fs from "node:fs";
import path from "node:path";
import { defineConfig, envField } from "astro/config";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";

function isDraftDay(date: string): boolean {
  const metaPath = path.join(process.cwd(), "src", "days", date, "meta.ts");
  if (!fs.existsSync(metaPath)) return false;
  return /\bdraft\s*:\s*true\b/.test(fs.readFileSync(metaPath, "utf8"));
}

// https://astro.build/config
export default defineConfig({
  site: "https://taegli.ch",
  build: {
    inlineStylesheets: "auto",
  },
  redirects: {
    "/status": "/d/2026-02-09/",
    "/valentine": "/d/2026-02-14/",
  },
  integrations: [
    sitemap({
      filter: (page) => {
        if (
          page === "https://taegli.ch/today/" ||
          page === "https://taegli.ch/404/" ||
          page === "https://taegli.ch/imprint/" ||
          page === "https://taegli.ch/privacy/" ||
          page === "https://taegli.ch/acknowledgements/"
        ) {
          return false;
        }
        const dayMatch = page.match(/\/d\/(\d{4}-\d{2}-\d{2})\/$/);
        if (dayMatch) {
          const date = dayMatch[1];
          if (isDraftDay(date)) return false;
          const now = new Date();
          const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
          return date <= todayStr;
        }
        return true;
      },
    }),
  ],
  env: {
    schema: {
      TAEGLICH_SALT: envField.string({ context: "server", access: "secret" }),
      PUBLIC_IMPRINT_NAME: envField.string({
        context: "client",
        access: "public",
      }),
      PUBLIC_IMPRINT_ADDRESS_LINE1: envField.string({
        context: "client",
        access: "public",
      }),
      PUBLIC_IMPRINT_ADDRESS_LINE2: envField.string({
        context: "client",
        access: "public",
      }),
      PUBLIC_IMPRINT_ADDRESS_LINE3: envField.string({
        context: "client",
        access: "public",
        optional: true,
      }),
      PUBLIC_IMPRINT_EMAIL: envField.string({
        context: "client",
        access: "public",
      }),
    },
  },
  vite: {
    plugins: [tailwindcss()],
  },
  devToolbar: {
    enabled: false,
  },
});
