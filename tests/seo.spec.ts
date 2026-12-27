import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const daysDir = path.join(process.cwd(), "src", "days");
const publishedSlugs = fs
  .readdirSync(daysDir)
  .filter((entry) => /^\d{4}-\d{2}-\d{2}$/.test(entry))
  .filter((slug) => fs.existsSync(path.join(daysDir, slug, "Artifact.astro")));

test.describe("SEO & GEO hygiene", () => {
  test("homepage serves as self-canonical editorial front door with WebSite schema", async ({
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

    // Verify homepage does not leak unrelated artifact stylesheets
    const linkedStylesheets = await page
      .locator('link[rel="stylesheet"]')
      .evaluateAll((els) => els.map((el) => el.getAttribute("href") ?? ""));
    expect(
      linkedStylesheets.some(
        (href) =>
          href.includes("Artifact") ||
          href.includes("press-start-2p") ||
          href.includes("jetbrains-mono"),
      ),
    ).toBe(false);

    // Verify WebSite + Person JSON-LD graph
    const ldJsonRaw = await page
      .locator('script[type="application/ld+json"]')
      .first()
      .textContent();
    expect(ldJsonRaw).toBeTruthy();
    const ldJson = JSON.parse(ldJsonRaw!);
    const graph = ldJson["@graph"] as Array<Record<string, unknown>>;
    expect(
      graph.some(
        (node) => node["@type"] === "WebSite" && node.name === "taeglich",
      ),
    ).toBe(true);
    expect(graph.some((node) => node["@type"] === "Person")).toBe(true);

    // Key discovery links present on homepage
    await expect(page.locator('a[href="/doppelkopf/"]').first()).toBeVisible();
    await expect(page.locator('a[href="/archive/"]').first()).toBeVisible();
    await expect(page.locator('a[href="/about/"]').first()).toBeVisible();
  });

  test("all published day pages have single h1, trailing-slash canonical, and JSON-LD", async ({
    page,
  }) => {
    for (const day of publishedSlugs) {
      await page.goto(`/d/${day}/`);

      await expect(
        page.locator("h1"),
        `/d/${day}/ should have 1 h1`,
      ).toHaveCount(1);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        "href",
        `https://taegli.ch/d/${day}/`,
      );
      await expect(
        page.locator('script[type="application/ld+json"]'),
      ).toHaveCount(1);
    }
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

  test("discovery endpoints (robots.txt, sitemap, llms.txt, rss.xml) are valid", async ({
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
    expect(sitemap).toContain("<loc>https://taegli.ch/</loc>");
    expect(sitemap).toContain("<loc>https://taegli.ch/archive/</loc>");
    expect(sitemap).toContain("<loc>https://taegli.ch/about/</loc>");
    expect(sitemap).toContain("<loc>https://taegli.ch/doppelkopf/</loc>");
    expect(sitemap).toContain(
      "<loc>https://taegli.ch/doppelkopf/classic/</loc>",
    );
    expect(sitemap).not.toContain("/imprint/");
    expect(sitemap).not.toContain("/privacy/");
    expect(sitemap).not.toContain("/today/");

    const llmsRes = await request.get("/llms.txt");
    expect(llmsRes.ok()).toBe(true);
    const llms = await llmsRes.text();
    expect(llms).toContain("# taeglich (https://taegli.ch)");
    expect(llms).toContain("https://taegli.ch/doppelkopf/");
    expect(llms).toContain("https://taegli.ch/d/2026-07-23/");

    const rssRes = await request.get("/rss.xml");
    expect(rssRes.ok()).toBe(true);
    const rss = await rssRes.text();
    expect(rss).toContain('<rss version="2.0"');
    expect(rss).toContain("<link>https://taegli.ch/</link>");
    expect(rss).toContain("https://taegli.ch/d/2026-07-23/");
  });
});
