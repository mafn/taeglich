import { test, expect } from "@playwright/test";

test.describe("2026-12-27 Delayed Santa", () => {
  test("SEO/GEO metadata, single visible h1, and mobile fit at 320px", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto("/d/2026-12-27");

    await expect(page.locator("h1:not(.sr-only)")).toHaveCount(1);
    await expect(page.locator("h1:not(.sr-only)")).toHaveText("Delayed Santa");
    await expect(page.locator("h1.sr-only")).toHaveCount(0);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      "https://taegli.ch/d/2026-12-27",
    );
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      /December 27/i,
    );

    const checkNoOverflow = async () => {
      const dimensions = await page.evaluate(() => ({
        clientWidth: document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth,
      }));
      expect(dimensions.scrollWidth).toBeLessThanOrEqual(
        dimensions.clientWidth,
      );
    };

    await checkNoOverflow();

    // Verify Advent calendar and stamped delivery slip also fit at 320px
    await page.locator('[data-gift-btn="advent"]').click();
    await expect(page.locator("#gift-panel-advent")).toBeVisible();
    await checkNoOverflow();

    await page.locator("[data-slip-btn]").click();
    await expect(page.locator("#gift-panel-slip")).toBeVisible();
    await page.locator("#forgive-btn").click();
    await checkNoOverflow();

    expect(errors).toEqual([]);
  });

  test("unwraps all four Dec 27 gifts, focuses Door 27, clears bottom nav pill on finale, persists, and re-wraps", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/d/2026-12-27");

    const soundToggle = page.locator("#sound-toggle");
    await expect(soundToggle).toHaveAttribute("aria-pressed", "false");
    await soundToggle.click();
    await expect(soundToggle).toHaveAttribute("aria-pressed", "true");
    await soundToggle.click();
    await expect(soundToggle).toHaveAttribute("aria-pressed", "false");

    await expect(page.locator("#unwrap-counter")).toHaveText("0 / 4 gifts");
    await expect(page.locator("#rewrap-all")).toBeDisabled();
    await expect(page.locator("#tray-empty")).toBeVisible();

    // Gift 1: Clearance Chocolate Santa via keyboard (full bite cycle -> spare -> 1 bite)
    const firstBox = page.locator('[data-gift-btn="chocolate"]');
    await firstBox.focus();
    await expect(firstBox).toBeFocused();
    await page.keyboard.press("Enter");

    await expect(page.locator("#gift-panel-chocolate")).toBeVisible();
    await expect(page.locator("#unwrap-counter")).toHaveText("1 / 4 gifts");
    const biteBtn = page.locator("#bite-choco-btn");
    await biteBtn.click();
    await expect(page.locator("#choco-stat")).toHaveText("1 bite taken");
    await biteBtn.click();
    await biteBtn.click();
    await expect(page.locator("#choco-stat")).toHaveText("Just foil left");
    await biteBtn.click();
    await expect(page.locator("#choco-stat")).toHaveText(
      "Whole (slightly dented)",
    );
    await biteBtn.click();
    await expect(page.locator("#choco-stat")).toHaveText("1 bite taken");

    // Gift 2: Pre-opened Advent Calendar focuses Door 27 (not Door 14) and cycles open -> eaten -> closed
    await page.locator('[data-gift-btn="advent"]').click();
    await expect(page.locator("#gift-panel-advent")).toBeVisible();
    await expect(page.locator("#door27-btn")).toBeFocused();

    await page.locator('[data-empty-door="6"]').click();
    await expect(page.locator('[data-empty-door="6"]')).toHaveAttribute(
      "data-poked",
      "true",
    );
    await expect(page.locator("#advent-caption")).toContainText("Door 6:");

    await page.locator("#door27-btn").click();
    await expect(page.locator("#door27-btn")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page.locator("#advent-caption")).toContainText(
      "Gewürzspekulatius",
    );
    await page.locator("#door27-btn").click();
    await expect(page.locator(".door27-eaten-crumbs")).toBeVisible();
    await expect(page.locator(".spekulatius-svg")).toBeHidden();

    // Poke an empty door before re-wrap check later
    await page.locator('[data-empty-door="6"]').click();

    // Gift 3: Silvester Wunderkerze sparkler
    await page.locator('[data-gift-btn="sparkler"]').click();
    await expect(page.locator("#gift-panel-sparkler")).toBeVisible();
    await page.locator("#light-sparkler-btn").click();
    await expect(page.locator("#sparkler-stat")).toHaveText("Sparking!");

    // Gift 4: Unreturned Market Mug updates the living-room stool
    await page.locator('[data-gift-btn="mug"]').click();
    await expect(page.locator("#gift-panel-mug")).toBeVisible();
    await expect(page.locator(".living-room")).toHaveAttribute(
      "data-gluhwein",
      "false",
    );
    await page.locator("#place-mug-btn").click();
    await expect(page.locator("#mug-stat")).toHaveText("Warming by the fire");
    await expect(page.locator(".living-room")).toHaveAttribute(
      "data-gluhwein",
      "true",
    );

    await expect(page.locator("#unwrap-counter")).toHaveText("4 / 4 gifts");

    // Unwrapped Delivery Slip sitting beside the boxes
    await page.locator("[data-slip-btn]").click();
    await expect(page.locator("#gift-panel-slip")).toBeVisible();
    await page.locator("#forgive-btn").click();
    await expect(page.locator("#slip-status")).toHaveText("Forgiven (Dec 27)");
    await expect(page.locator("#finale-banner")).toBeVisible();

    // Finale banner must clear the compact bottom site nav pill on 1280x900 desktop at scrollY=0
    const overlapCheck = await page.evaluate(() => {
      window.scrollTo(0, 0);
      const banner = document
        .querySelector("#finale-banner")
        ?.getBoundingClientRect();
      const pill = document
        .querySelector('nav[aria-label="Site"]')
        ?.getBoundingClientRect();
      return {
        bannerBottom: banner?.bottom ?? 0,
        pillTop: pill?.top ?? 9999,
      };
    });
    expect(overlapCheck.bannerBottom).toBeLessThanOrEqual(overlapCheck.pillTop);

    // Persistence across reload (sparkler lit state normalizes to Burned out)
    await page.reload();
    await expect(page.locator("#unwrap-counter")).toHaveText("4 / 4 gifts");
    await expect(page.locator(".living-room")).toHaveAttribute(
      "data-gluhwein",
      "true",
    );
    await expect(page.locator("#slip-status")).toHaveText("Forgiven (Dec 27)");
    await expect(page.locator("#finale-banner")).toBeVisible();

    await page.locator('[data-gift-btn="sparkler"]').click();
    await expect(page.locator("#sparkler-stat")).toHaveText("Burned out");

    await firstBox.click();
    await expect(page.locator("#choco-stat")).toHaveText("1 bite taken");

    // Re-wrap resets state, persistence, and stale poked door highlight
    await page.locator("#rewrap-all").click();
    await expect(page.locator("#unwrap-counter")).toHaveText("0 / 4 gifts");
    await expect(page.locator("#tray-empty")).toBeVisible();
    await expect(page.locator("#finale-banner")).toBeHidden();
    await expect(page.locator(".living-room")).toHaveAttribute(
      "data-gluhwein",
      "false",
    );
    await expect(page.locator('[data-empty-door="6"]')).not.toHaveAttribute(
      "data-poked",
      "true",
    );

    await page.reload();
    await expect(page.locator("#unwrap-counter")).toHaveText("0 / 4 gifts");
    expect(errors).toEqual([]);
  });

  test("guards rapid double-clicks, Re-wrap races, and corrupted localStorage", async ({
    page,
  }) => {
    await page.goto("/d/2026-12-27");

    // Rapid triple-click within the 170ms unwrap window should only count once
    const chocoBtn = page.locator('[data-gift-btn="chocolate"]');
    await chocoBtn.evaluate((el) => {
      const btn = el as HTMLElement;
      btn.click();
      btn.click();
      btn.click();
    });
    await page.waitForTimeout(260);
    await expect(page.locator("#unwrap-counter")).toHaveText("1 / 4 gifts");

    // Clicking Re-wrap during another box's 170ms unwrap cancels the pending timer
    await page.evaluate(() => {
      (
        document.querySelector('[data-gift-btn="advent"]') as HTMLElement
      )?.click();
      (document.querySelector("#rewrap-all") as HTMLElement)?.click();
    });
    await page.waitForTimeout(260);
    await expect(page.locator("#unwrap-counter")).toHaveText("0 / 4 gifts");
    await expect(page.locator("#tray-empty")).toBeVisible();

    // Corrupted localStorage: duplicate unwrapped IDs + decimal bites + lit sparkler
    await page.evaluate(() => {
      window.localStorage.setItem(
        "taeglich:2026-12-27:v4",
        JSON.stringify({
          unwrapped: ["chocolate", "chocolate", "chocolate", "chocolate"],
          selected: "chocolate",
          bites: 1.5,
          sparklerState: "lit",
          forgiven: true,
        }),
      );
    });
    await page.reload();
    await expect(page.locator("#unwrap-counter")).toHaveText("1 / 4 gifts");
    await expect(page.locator("#finale-banner")).toBeHidden();
    await expect(page.locator("#choco-stat")).toHaveText("1 bite taken");
    await expect(page.locator("#choco-caption")).not.toBeEmpty();

    // Malformed JSON falls back cleanly
    await page.evaluate(() => {
      window.localStorage.setItem("taeglich:2026-12-27:v4", "{broken-json");
    });
    await page.reload();
    await expect(page.locator("#unwrap-counter")).toHaveText("0 / 4 gifts");
  });

  test("respects prefers-reduced-motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/d/2026-12-27");

    const flakeAnimation = await page
      .locator(".w-flake")
      .first()
      .evaluate((el) => getComputedStyle(el).animationName);
    expect(flakeAnimation).toBe("none");

    await page.locator('[data-gift-btn="chocolate"]').click();
    await expect(page.locator("#gift-panel-chocolate")).toBeVisible();
  });

  test("remains readable without JavaScript and hides dead interactive controls", async ({
    browser,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();

    await page.goto("/d/2026-12-27");

    await expect(page.locator("h1:not(.sr-only)")).toHaveText("Delayed Santa");
    await expect(page.locator("#gift-panel-chocolate")).toBeVisible();
    await expect(page.locator("#gift-panel-advent")).toBeVisible();
    await expect(page.locator("#gift-panel-slip")).toBeVisible();
    await expect(page.locator("#bite-choco-btn")).toBeHidden();
    const noscriptTexts = await page.locator("noscript").allTextContents();
    expect(
      noscriptTexts.some((t) => t.includes("JavaScript is off")),
    ).toBeTruthy();

    await context.close();
  });
});
