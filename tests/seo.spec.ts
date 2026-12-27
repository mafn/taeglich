import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const daysDir = path.join(process.cwd(), "src", "days");
const todayStr = (() => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
})();

const shippedSlugs = fs
  .readdirSync(daysDir)
  .filter((entry) => /^\d{4}-\d{2}-\d{2}$/.test(entry))
  .filter((slug) => fs.existsSync(path.join(daysDir, slug, "Artifact.astro")))
  .sort((a, b) => b.localeCompare(a));

const releasedSlugs = shippedSlugs.filter((slug) => slug <= todayStr);

test.describe("SEO & discovery hygiene", () => {
  test("homepage serves as a minimal self-canonical front door with WebSite schema", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(page).toHaveTitle("taeglich — Daily Digital Artifacts");
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      "https://taegli.ch/",
    );
    await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute(
      "content",
      "taeglich",
    );
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
      "content",
      "https://taegli.ch/",
    );
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      "content",
      "https://taegli.ch/og-default.png",
    );
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
      "content",
      "summary_large_image",
    );
    await expect(
      page.locator('link[rel="alternate"][type="application/rss+xml"]'),
    ).toHaveAttribute("href", "/rss.xml");

    // Verify homepage loads at most 1 external stylesheet (no artifact CSS leak)
    const stylesheetCount = await page
      .locator('link[rel="stylesheet"]')
      .count();
    expect(stylesheetCount).toBeLessThanOrEqual(1);

    // Verify WebSite JSON-LD without exposing Person / imprint identity
    const ldJsonRaw = await page
      .locator('script[type="application/ld+json"]')
      .first()
      .textContent();
    expect(ldJsonRaw).toBeTruthy();
    const ldJson = JSON.parse(ldJsonRaw!);
    expect(ldJson["@type"]).toBe("WebSite");
    expect(ldJson.name).toBe("taeglich");
    expect(ldJson.author).toBeUndefined();

    // Key discovery links present on homepage
    await expect(page.locator('a[href="/today/"]').first()).toBeVisible();
    await expect(page.locator('a[href="/archive/"]').first()).toBeVisible();
    await expect(page.locator('a[href="/doppelkopf/"]').first()).toBeVisible();
    await expect(page.locator('a[href="/about/"]').first()).toBeVisible();
    await expect(page.locator('a[href="/rss.xml"]').first()).toBeVisible();
  });

  test("all shipped day pages have single h1, trailing-slash canonical, and valid JSON-LD", async ({
    page,
  }) => {
    for (const day of shippedSlugs) {
      await page.goto(`/d/${day}/`);

      await expect(
        page.locator("h1"),
        `/d/${day}/ should have 1 h1`,
      ).toHaveCount(1);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        "href",
        `https://taegli.ch/d/${day}/`,
      );
      const rawLd = await page
        .locator('script[type="application/ld+json"]')
        .textContent();
      expect(rawLd).toBeTruthy();
      const parsed = JSON.parse(rawLd!);
      expect(parsed["@graph"]).toHaveLength(2);
      expect(parsed["@graph"][0]["@type"]).toBe("CreativeWork");
      expect(parsed["@graph"][0].author).toBeUndefined();
      expect(parsed["@graph"][1]["@type"]).toBe("BreadcrumbList");
    }

    // Verify German artifact declares inLanguage: "de" via DayMeta.lang
    await page.goto("/d/2026-07-21/");
    const deLd = JSON.parse(
      (await page.locator('script[type="application/ld+json"]').textContent())!,
    );
    expect(deLd["@graph"][0].inLanguage).toBe("de");
  });

  test("doppelkopf hub has a single h1 and trailing-slash canonical", async ({
    page,
  }) => {
    await page.goto("/doppelkopf/");
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      "https://taegli.ch/doppelkopf/",
    );
  });

  test("noindex utility and legal pages omit canonical tags", async ({
    browser,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();

    for (const route of [
      "/today/",
      "/404/",
      "/imprint/",
      "/privacy/",
      "/acknowledgements/",
    ]) {
      await page.goto(route);
      await expect(
        page.locator('meta[name="robots"]'),
        `${route} should have noindex`,
      ).toHaveAttribute("content", /noindex/);
      await expect(
        page.locator('link[rel="canonical"]'),
        `${route} should omit canonical`,
      ).toHaveCount(0);
    }

    await context.close();
  });

  test("/today/ resolves newest shipped day <= local date and falls back to /archive/", async ({
    page,
  }) => {
    const firstDay = releasedSlugs.at(-1)!;
    // Exact date match
    await page.clock.setFixedTime(new Date(`${firstDay}T12:00:00Z`));
    await page.goto("/today/");
    await expect(page).toHaveURL(new RegExp(`/d/${firstDay}/?$`));

    // Gap day after a shipped artifact (2026-02-12 falls between 2026-02-11 and 2026-02-14)
    await page.clock.setFixedTime(new Date("2026-02-12T12:00:00Z"));
    await page.goto("/today/");
    await expect(page).toHaveURL(/\/d\/2026-02-11\/?$/);

    // Date after all shipped artifacts falls back to newest shipped day
    await page.clock.setFixedTime(new Date("2099-01-01T12:00:00Z"));
    await page.goto("/today/");
    await expect(page).toHaveURL(new RegExp(`/d/${releasedSlugs[0]}/?$`));

    // Date before any shipped artifact falls back to /archive/ (never exposes future day)
    await page.clock.setFixedTime(new Date("2025-01-01T12:00:00Z"));
    await page.goto("/today/");
    await expect(page).toHaveURL(/\/archive\/?$/);
  });

  test("discovery endpoints (robots.txt, sitemap, rss.xml) match released artifacts", async ({
    request,
  }) => {
    const robotsRes = await request.get("/robots.txt");
    expect(robotsRes.ok()).toBe(true);
    const robots = await robotsRes.text();
    expect(robots).toContain("Allow: /");
    expect(robots).toContain("Sitemap: https://taegli.ch/sitemap-index.xml");
    expect(robots).not.toContain("Disallow: /imprint");
    expect(robots).not.toContain("Disallow: /privacy");

    const sitemapRes = await request.get("/sitemap-0.xml");
    expect(sitemapRes.ok()).toBe(true);
    const sitemap = await sitemapRes.text();
    const sitemapLocs = Array.from(
      sitemap.matchAll(/<loc>([^<]+)<\/loc>/g),
      (m) => m[1],
    );
    expect(sitemapLocs).toContain("https://taegli.ch/");
    expect(sitemapLocs).toContain("https://taegli.ch/archive/");
    expect(sitemapLocs).toContain("https://taegli.ch/about/");
    expect(sitemapLocs).toContain("https://taegli.ch/doppelkopf/");
    for (const day of releasedSlugs) {
      expect(sitemapLocs).toContain(`https://taegli.ch/d/${day}/`);
    }
    expect(sitemapLocs).not.toContain("https://taegli.ch/doppelkopf/classic/");
    expect(sitemapLocs).not.toContain("https://taegli.ch/imprint/");
    expect(sitemapLocs).not.toContain("https://taegli.ch/privacy/");
    expect(sitemapLocs).not.toContain("https://taegli.ch/today/");

    const rssRes = await request.get("/rss.xml");
    expect(rssRes.ok()).toBe(true);
    const rss = await rssRes.text();
    const rssLinks = Array.from(
      rss.matchAll(/<item>[\s\S]*?<link>([^<]+)<\/link>/g),
      (m) => m[1],
    );
    expect(rssLinks).toHaveLength(releasedSlugs.length);
    for (const day of releasedSlugs) {
      expect(rssLinks).toContain(`https://taegli.ch/d/${day}/`);
    }

    // llms.txt was intentionally dropped
    const llmsRes = await request.get("/llms.txt");
    expect(llmsRes.status()).toBe(404);
  });
});
