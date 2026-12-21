import { chromium } from "playwright-core";
import binary from "@sparticuz/chromium";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const browser = await chromium.launch({
  args: binary.args,
  executablePath: await binary.executablePath(),
  headless: true,
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
  });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(process.env.TEST_URL || "http://localhost:3000", {
    waitUntil: "networkidle",
  });
  const btn = (name) => page.getByRole("button", { name, exact: true });
  const card = (name) =>
    page.locator("article .card").filter({ hasText: name }).first();
  assert.equal(await page.locator("article").count(), 21);
  if (process.env.CAPTURE) await page.screenshot({ path: process.env.CAPTURE });
  await btn("Favorite Word Counter").click();
  await btn("Favorites").click();
  assert.equal(await page.locator("article").count(), 1);
  await card("Word Counter").click();
  await page.locator("textarea").fill("Hello there");
  await btn("Run tool").click();
  await page.getByText(/2 words/).waitFor();
  await btn("Close").click();
  await btn("Recent").click();
  assert.equal(await page.locator("article").count(), 1);
  await page.locator("nav button").first().click();
  await btn("AI Tools").click();
  assert.equal(await page.locator("article").count(), 7);
  await page.locator(".categories button").first().click();
  await btn("List view").click();
  await btn("Grid view").click();
  await btn("Toggle theme").click();
  await btn("Toggle theme").click();
  await page.locator("input[type=search]").fill("JSON");
  await card("JSON").click();
  await page.locator("textarea").fill("invalid");
  await btn("Run tool").click();
  await page.getByText(/Invalid JSON/).waitFor();
  await btn("Close").click();
  await btn("Clear search").click();
  for (const [name, width, height] of [
    ["Compressor", 500, 520],
    ["Resizer", 512, 512],
    ["Image Converter", 500, 520],
    ["Upscaler", 1000, 960],
  ]) {
    await card(name).click();
    const input = page.locator("input[type=file]");
    const submit = page.locator("form button");
    await input.setInputFiles({
      name: "broken.png",
      mimeType: "image/png",
      buffer: Buffer.from("bad"),
    });
    await submit.click();
    await page.getByText(/could not be read/).waitFor();
    await input.setInputFiles(
      "public/" + (name === "Upscaler" ? "ring" : "cube") + ".webp",
    );
    await submit.click();
    await page
      .locator(".panel a,.panel .error")
      .first()
      .waitFor({ timeout: 90000 });
    assert.equal(
      await page
        .locator(".panel .error")
        .allTextContents()
        .then((e) => e.join("")),
      "",
    );
    const [dl] = await Promise.all([
      page.waitForEvent("download"),
      page.locator(".panel a").click(),
    ]);
    const bytes = await readFile(await dl.path());
    assert.ok(bytes.length > 100);
    const dim = await page.evaluate(async () => {
      const b = await createImageBitmap(
        await (await fetch(document.querySelector(".panel a").href)).blob(),
      );
      return [b.width, b.height];
    });
    assert.deepEqual(dim, [width, height]);
    console.log(name, dim, bytes.length);
    await btn("Close").click();
  }
  for (const width of [360, 390, 768, 1024, 1366]) {
    await page.setViewportSize({ width, height: 850 });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await btn("Favorites").click();
    await page.locator("nav button").first().click();
  }
  assert.deepEqual(errors, []);
  console.log(
    "Navigation, responsive overflow, validation, uploads and downloads passed",
  );
} finally {
  await browser.close();
}
