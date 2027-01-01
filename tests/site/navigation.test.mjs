// Going from page to page: the menu answers at once, the next page starts at its top and ends fully visible, and the wheel glides.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { BASE, launch } from "./setup.mjs";

let browser;
before(async () => { browser = await launch(); });
after(() => browser.close());

const visit = async (path, options) => {
  const page = await browser.newPage({ baseURL: BASE, viewport: { width: 1280, height: 860 }, ...options });
  await page.goto(path, { waitUntil: "networkidle" });
  return page;
};
const top = (page) => page.evaluate(() => Math.round(scrollY));
/** Entrances that are still running: everything the site starts from a script in the main part. */
const moving = (page) => page.evaluate(() => document.querySelector("main").getAnimations({ subtree: true }).filter((a) => a.constructor === Animation && a.playState === "running").length);
const settled = (page) => page.waitForFunction(() => { const main = document.querySelector("main"); return getComputedStyle(main).opacity === "1" && !main.getAnimations({ subtree: true }).some((a) => a.constructor === Animation && a.playState === "running"); });

test("the menu answers at once and the next page rises from its top", async () => {
  const page = await visit("/etkinlikler/");
  await page.mouse.move(600, 500);
  await page.mouse.wheel(0, 400);
  let answer;
  const held = new Promise((resolve) => { answer = resolve; });
  await page.route("**/forum/?_rsc*", async (route) => { await held; await route.continue(); });
  const link = page.locator('header nav a[href="/forum/"]');
  await link.dispatchEvent("click");
  await page.locator("main.leaving").waitFor();
  assert.equal(await link.getAttribute("aria-current"), "page");
  answer();
  await page.waitForURL("**/forum/");
  await page.waitForFunction(() => document.querySelector("main").getAnimations({ subtree: true }).some((a) => a.constructor === Animation));
  await settled(page);
  assert.equal(await top(page), 0);
  assert.equal(await page.locator("main.leaving, .on-its-way").count(), 0);
});

test("the wheel glides, and going back finds the page as it was left", async () => {
  const page = await visit("/firsatlar/");
  await page.waitForFunction(() => "lenis" in window);
  await page.mouse.move(600, 500);
  await page.mouse.wheel(0, 500);
  await page.waitForFunction(() => scrollY > 0);
  assert.ok(await top(page) < 500, "on its way, not there at once");
  await page.waitForFunction(() => Math.round(scrollY) === 500);
  await page.locator('header nav a[href="/forum/"]').click();
  await page.waitForURL("**/forum/");
  await settled(page);
  await page.goBack();
  await page.waitForURL("**/firsatlar/");
  await page.waitForFunction(() => Math.round(scrollY) === 500);
  assert.equal(await moving(page), 0);
});

test("nothing moves for those who prefer less motion", async () => {
  const page = await visit("/firsatlar/", { reducedMotion: "reduce" });
  await page.locator('header nav a[href="/forum/"]').click();
  await page.waitForURL("**/forum/");
  assert.equal(await moving(page), 0);
  assert.equal(await page.evaluate(() => "lenis" in window), false);
});
