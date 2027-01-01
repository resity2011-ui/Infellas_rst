// The start page: every choice in "What are you looking for?" leads to the right list, on every width.
import assert from "node:assert/strict";
import test, { after } from "node:test";
import { BASE as baseURL, launch } from "./setup.mjs";

const browser = await launch();
after(() => browser.close());

// The logo fills the room under the words. In its picture it starts at 52.4% of the height, see .hero-art in globals.css.
for (const locale of ["tr-TR", "en-US"]) test(`the logo stands clear of the words on a tall screen, ${locale}`, async () => {
  const page = await browser.newPage({ baseURL, locale, reducedMotion: "reduce" });
  for (const [width, height] of [[320, 568], [360, 640], [375, 553], [375, 667], [390, 664], [390, 844], [430, 932], [768, 1024], [1024, 1366]]) {
    await page.setViewportSize({ width, height });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const { words, logo, bottom, end } = await page.locator(".hero").evaluate((hero) => {
      const picture = hero.querySelector("canvas").getBoundingClientRect(), buttons = [...hero.querySelectorAll(".btn")].map((b) => b.getBoundingClientRect().bottom);
      return { words: Math.max(...buttons), logo: picture.top + picture.height * 0.524, bottom: picture.bottom, end: hero.getBoundingClientRect().bottom };
    });
    assert.ok(logo >= words + 12, `${width}x${height}: the words end at ${words}, the logo starts at ${logo}`);
    assert.ok(Math.abs(bottom - end) < 1, `${width}x${height}: the picture reaches the end of the hero`);
  }
  await page.close();
});

for (const locale of ["tr-TR", "en-US"]) test(`start page, ${locale}`, async () => {
  const page = await browser.newPage({ baseURL, locale, reducedMotion:"reduce" });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.goto("/", {waitUntil:"domcontentloaded"});
  const panel = page.locator("#kesfet");
  await page.setViewportSize({width: 1600, height: 1100});
  const hero = page.locator("main > section").first();
  assert.equal(await hero.locator("button, a[href='#kesfet']").count(), 0);
  assert.ok((await hero.boundingBox()).height >= 1100);
  await panel.scrollIntoViewIfNeeded();
  const goals = panel.getByRole("group").getByRole("button");
  const values = [
    ["hibe","30","/firsatlar/?tur=hibe&sure=30"],
    ["kurucu-ortak","uzaktan","/ekip/?tur=kurucu-ortak&calisma=uzaktan"],
    ["cevre","prototip","/startuplar/?alan=cevre&asama=prototip"],
    ["acik","oy","/forum/konular/?tur=soru&durum=acik&sira=oy"],
  ];
  for (const width of [320, 375, 768, 1024, 1440]) {
    await page.setViewportSize({width,height:800});
    assert.ok((await hero.boundingBox()).height >= 800);
    for (const [i,[first,second,url]] of values.entries()) {
      await goals.nth(i).click();
      await panel.locator("select").first().selectOption(first);
      await panel.locator("select").last().selectOption(second);
      assert.equal(await panel.locator("a.btn-primary").getAttribute("href"),url);
      assert.ok(await panel.locator("img").evaluate(async image => { await image.decode(); return image.naturalWidth > 0; }));
      assert.ok(await panel.evaluate(el => [el,...el.querySelectorAll("button")].every(n => n.scrollWidth <= n.clientWidth+1)), locale+" "+width+" "+url);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),locale+" "+width);
    }
    await goals.nth(0).focus();
    await page.keyboard.press("Enter");
    assert.equal(await panel.locator("a.btn-primary").getAttribute("href"),values[0][2]);
    await panel.getByRole("button",{ name: /Reset|Sıfırla/ }).click();
    assert.equal(await panel.locator("a.btn-primary").getAttribute("href"),"/firsatlar/");
  }
  assert.equal(await page.locator(".story-steps li[data-i] a").count(),5);
  assert.equal(await page.locator(".discovery-object").evaluate(el=>getComputedStyle(el).animationName),"none");
  assert.equal(await page.locator("canvas").first().evaluate(el => getComputedStyle(el).opacity),"0");
  assert.deepEqual(errors,[]);
  await page.close();
});

test("without a graphics card the picture stays, and the page is never held up", async () => {
  const page = await browser.newPage({ baseURL, locale: "tr-TR" });
  // The browser answers as on a computer without a card, and the contexts opened all the same are counted.
  await page.addInitScript(() => {
    const open = HTMLCanvasElement.prototype.getContext;
    window.stages = 0;
    HTMLCanvasElement.prototype.getContext = function (kind, options) {
      if (options?.failIfMajorPerformanceCaveat) return null;
      if (/^webgl/.test(kind)) window.stages++;
      return open.call(this, kind, options);
    };
  });
  await page.goto("/giris/");
  await page.evaluate(() => { document.cookie = "acilis=1; path=/"; });
  await page.goto("/");
  await page.waitForFunction(() => sessionStorage.getItem("still") === "1");
  const pressed = Date.now();
  await page.getByRole("button", { name: "Hızlı arama" }).click();
  await page.getByRole("dialog", { name: "Hızlı arama" }).waitFor();
  assert.ok(Date.now() - pressed < 1500, "the search opens at once");
  assert.equal(await page.evaluate(() => window.stages), 0);
  assert.equal(await page.locator("canvas").first().evaluate((el) => getComputedStyle(el).opacity), "0");
  await page.close();
});
