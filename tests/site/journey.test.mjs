// The whole road through the site with a founder, an applicant and a visitor, in a real browser.
// Every step builds on the one before it, so they run in order and stop at the first that fails.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test, { after, before } from "node:test";
import { BASE, launch, mailLink, person, sql, until } from "./setup.mjs";

const run = Date.now().toString(36).slice(-5);
const NAME = `Tarla Defteri ${run}`, FOUNDER = `deniz-${run}@example.com`, APPLICANT = `ege-${run}@example.com`;
const PICTURE = "public/art/v2/og.jpg";
const AXE = readFileSync("node_modules/axe-core/axe.min.js", "utf8");
const at = {};
const work = () => at.startup.replace("startuplar", "calisma-alani");
const path = (page) => new URL(page.url()).pathname;
const username = (email) => sql(`select username from public.profiles join auth.users using (id) where email = '${email}'`);

let browser, visitor, founder, applicant, failed;
before(async () => {
  browser = await launch();
  [visitor, founder, applicant] = await Promise.all([person(browser), person(browser), person(browser, { viewport: { width: 390, height: 844 }, hasTouch: true })]);
});
after(() => browser.close());

const step = (name, run) => test(name, async (t) => {
  if (failed) return t.skip("an earlier step failed");
  failed = true;
  await run();
  failed = false;
});

async function signUp(page, name, email) {
  await page.open("/kayit/?sonra=%2Fstartuplar%2Fyeni%2F");
  await page.fill("#full_name", name);
  await page.fill("#email", email);
  await page.fill("[name=password]", "parola-1234");
  await page.send();
  await page.goto(await mailLink(email));
  await page.main.locator("button.btn-primary").click();
  await page.waitForURL("**/startuplar/yeni/");
}

step("a visitor can read everything public, and nothing else", async () => {
  for (const url of ["/", "/firsatlar/", "/firsatlar/1812-bigg-yatirim/", "/startuplar/", "/ekip/", "/ekip/kisiler/", "/forum/", "/forum/konular/", "/etkinlikler/", "/fikir-atolyesi/", "/giris/", "/kayit/", "/gizlilik/", "/sitemap.xml", "/robots.txt"])
    assert.equal((await visitor.request.get(url)).status(), 200, url);
  for (const url of ["/yok/", "/startuplar/yok/", "/forum/konu/yok/", "/uye/yok/"]) assert.equal((await visitor.request.get(url)).status(), 404, url);
  for (const url of ["/calisma-alani/", "/ayarlar/", "/bildirimler/", "/startuplar/yeni/", "/yonetim/"]) {
    await visitor.open(url);
    assert.ok(visitor.url().includes("/giris/?sonra="), url);
  }
});

step("a search forgives a typing mistake", async () => {
  await visitor.open("/firsatlar/?ara=deiz+araci");
  await visitor.see("Deniz Aracı");
});

step("two people sign up with their e-mail", async () => {
  await signUp(founder, "Deniz Kaya", FOUNDER);
  await signUp(applicant, "Ege Şahin", APPLICANT);
});

step("the founder adds a startup and opens a role", async () => {
  await founder.open("/startuplar/yeni/");
  for (const [field, text] of Object.entries({ name: NAME, tagline: "Sulama kaydı tutan defter", problem: "Su boşa gidiyor.", solution: "Üç dokunuşta kayıt.", audience: "Küçük çiftçiler" })) await founder.fill(`[name=${field}]`, text);
  await founder.selectOption("[name=field]", "tarim");
  await founder.selectOption("[name=stage]", "fikir");
  await founder.send();
  await founder.waitForURL(/startuplar\/tarla/);
  at.startup = path(founder);
  await founder.button(/rol/i).first().click();
  await founder.fill("[name=title]", "Mobil geliştirici");
  await founder.selectOption("[name=kind]", "kurucu-ortak");
  await founder.selectOption("[name=work_mode]", "uzaktan");
  await founder.fill("[name=skills]", "React Native, TypeScript");
  await founder.fill("textarea[name=description]", "İlk sürümü birlikte çıkaracağız.");
  await founder.button(/yayımla|kaydet/i).last().click();
  at.role = await founder.main.locator('a[href^="/ekip/"]').first().getAttribute("href");
});

step("the applicant applies, the founder is told", async () => {
  await applicant.open(at.role);
  await applicant.main.locator("textarea").fill("İki uygulama yayımladım.");
  await applicant.send();
  await until(() => sql(`select count(*) from public.applications a join public.roles r on r.id = a.role_id join public.startups s on s.id = r.startup_id where s.name = '${NAME}'`) === "1", "the application");
  await founder.open("/");
  await founder.getByRole("button", { name: /Bildirimler, 1/ }).click();
  await founder.locator("header li button").first().click();
  await founder.waitForURL(/basvuru/);
  at.application = path(founder);
});

step("the account menu and the notifications can be read on the stage of the home page", async () => {
  for (const page of [founder, applicant]) {
    await page.open("/");
    for (const name of ["Hesap menüsü", /^Bildirimler/]) {
      await page.getByRole("button", { name }).click();
      const faint = await page.locator("header [aria-expanded=true] + div").evaluate((panel) => {
        const ground = getComputedStyle(panel).backgroundColor;
        return [panel, ...panel.querySelectorAll("*")].filter((e) => getComputedStyle(e).color === ground).map((e) => e.outerHTML.slice(0, 120));
      });
      assert.deepEqual(faint, []);
    }
  }
});

step("messages arrive live and leave a half-written one alone", async () => {
  await Promise.all([applicant.open(at.application), founder.open(at.application)]);
  await applicant.main.locator("textarea").last().fill("yarım kalan mesaj");
  await founder.main.locator("textarea").last().fill("Haftada kaç saat ayırabilirsin?");
  await founder.button(/gönder/i).click();
  await applicant.getByText("Haftada kaç saat").waitFor();
  assert.equal(await applicant.main.locator("textarea").last().inputValue(), "yarım kalan mesaj");
});

step("accepting opens the workspace to both", async () => {
  assert.equal((await applicant.request.get(work())).status(), 404);
  await founder.button(/kabul/i).first().click();
  await founder.agree();
  await until(async () => (await applicant.request.get(work())).status() === 200, "the workspace");
  await visitor.open(work());
  assert.ok(visitor.url().includes("/giris/"));
});

step("tasks, calendar, notes, files and team chat", async () => {
  await founder.open(work());
  await founder.fill("#title", "Alan adını araştır");
  await founder.send();
  await founder.button(/tamamlandı olarak/).first().click();
  await until(() => sql("select count(*) from public.workspace_items where done") === "1", "the task is done");
  await founder.open(`${work()}takvim/`);
  await founder.fill("[name=title]", "Demo provası");
  await founder.fill("[name=due_on]", "2027-01-20");
  await founder.send();
  await founder.see("Demo provası");
  await founder.open(`${work()}notlar/`);
  await founder.fill("[name=body]", "Pazartesi 20.00 toplantı.");
  await founder.send();
  await founder.see("Pazartesi 20.00");
  await founder.open(`${work()}dosyalar/`);
  await founder.fill("[name=title]", "Sunum");
  await founder.fill("[name=url]", "https://example.com/sunum");
  await founder.send();
  await founder.see("example.com");
  await Promise.all([applicant.open(`${work()}mesajlar/`), founder.open(`${work()}mesajlar/`)]);
  await applicant.main.locator("textarea").fill("Ekibe katıldım, selam!");
  await applicant.button(/gönder/i).click();
  await founder.getByText("Ekibe katıldım").waitFor();
});

step("a topic, a reply with a mention, a quote, a vote and the solution", async () => {
  await applicant.open("/forum/yeni/");
  await applicant.fill("[name=title]", "İlk yatırım görüşmesine ne götürmeli?");
  await applicant.locator("[name=forum_id]").selectOption({ index: 2 });
  await applicant.fill("[name=body]", "**İki hafta sonra** ilk görüşmemiz var.\n\n- Sunum\n- Rakip tablosu");
  await applicant.fill("[name=tags]", "yatırım, sunum");
  await applicant.send();
  await applicant.waitForURL(/forum\/konu\//);
  at.topic = path(applicant);
  await founder.open(at.topic);
  await founder.main.locator("strong", { hasText: "İki hafta sonra" }).waitFor();
  await founder.button(/Yararlı/).first().click();
  await founder.button("Alıntıla").first().click();
  await until(async () => (await founder.main.locator("textarea").last().inputValue()).includes(">"), "the quote");
  await founder.main.locator("textarea").last().fill(`@${username(APPLICANT)} Kısa bir demo videosu götür.`);
  await founder.button(/^Yanıt/).last().click();
  await founder.see("demo videosu");
  await applicant.open(at.topic);
  await applicant.button(/Çözüm ola/).first().click();
  await applicant.button("Çözüm seçimini kaldır").first().waitFor();
});

step("an event lands in the calendar of whoever joins", async () => {
  await founder.open("/etkinlikler/yeni/");
  await founder.fill("[name=name]", `Kurucular buluşması ${run}`);
  await founder.fill("textarea[name=description]", "Öğrenci kurucular tanışıyor.");
  await founder.fill("[name=starts_at]", "2027-01-15T18:30");
  await founder.fill("[name=place]", "ODTÜ, Ankara");
  await founder.send();
  await founder.waitForURL(/etkinlikler\/kurucular/);
  await applicant.open(path(founder));
  await applicant.button("Katıl").click();
  await applicant.see("Katılıyorsun");
  await applicant.open(`${work()}takvim/`);
  await applicant.see(`Kurucular buluşması ${run}`);
});

step("a comment, a report and a saved opportunity", async () => {
  await applicant.open(at.startup);
  await applicant.getByPlaceholder(/geri bildirim/).fill("Fiyatı nasıl belirleyeceksiniz?");
  await applicant.button("Yorum yaz").click();
  await applicant.see("Fiyatı nasıl");
  await founder.open("/bildirimler/");
  await founder.see(/yorum/i);
  await founder.open(at.startup);
  await founder.button(/Şikâyet/).first().click();
  await founder.locator("dialog[open] textarea").fill("Deneme şikâyeti");
  await founder.agree();
  await founder.getByText("Şikâyetin yöneticiye").waitFor();
  await applicant.open("/firsatlar/insansiz-deniz-araci-yarismasi-2027/");
  await applicant.button(/Kaydet/).first().click();
  await until(() => sql("select count(*) from public.saved_opportunities") !== "0", "the saved opportunity");
});

step("the profile, with a picture", async () => {
  await founder.open("/ayarlar/");
  await founder.setInputFiles("main input[type=file]", PICTURE);
  await until(() => founder.main.locator("input[name=avatar_path]").inputValue(), "the upload");
  await founder.button("Profili kaydet").click();
  await until(() => sql(`select avatar_path from public.profiles where username = '${username(FOUNDER)}'`), "the picture");
  await applicant.open("/ayarlar/");
  for (const [field, text] of Object.entries({ title: "Bilgisayar mühendisliği", bio: "Mobil uygulama geliştiriyorum.", skills: "React Native, Tasarım", weekly_hours: "12", github: "https://github.com/ornek" })) await applicant.fill(`[name=${field}]`, text);
  await applicant.send();
  await until(() => sql(`select weekly_hours from public.profile_member_details join public.profiles on id = user_id where username = '${username(APPLICANT)}'`) === "12", "the profile");
  const file = await (await founder.request.get("/ayarlar/veri/")).json();
  assert.ok(Object.keys(file).length > 5);
});

step("the admin panel exists only for admins", async () => {
  assert.equal((await founder.open("/yonetim/")).status(), 404);
  sql(`insert into public.admins (user_id) select id from auth.users where email = '${FOUNDER}'`);
  for (const url of ["", "firsatlar/", "firsatlar/yeni/", "sikayetler/", "icerik/", "icerik/?tur=comment&ara=fiyat", "icerik/?tur=topic", "icerik/?tur=reply", "icerik/?tur=event", "uyeler/", "basvurular/", "forum/"]) {
    assert.equal((await founder.open(`/yonetim/${url}`)).status(), 200, url);
    assert.doesNotMatch(await founder.main.innerText(), /yüklenemedi|bulunamadı/, url);
  }
});

step("an admin checks an opportunity, blocks a member and names a moderator", async () => {
  await founder.open("/yonetim/firsatlar/");
  await founder.button("Bugün kontrol ettim").first().click();
  await until(() => sql("select count(*) from public.opportunities where checked_on is not null") !== "0", "the check");
  await founder.open("/yonetim/uyeler/?ara=" + APPLICANT);
  await founder.button("Engelle").click();
  await founder.agree();
  await founder.button("Engeli kaldır").waitFor();
  await applicant.open("/forum/yeni/");
  assert.equal(await applicant.main.locator("[name=title]").count(), 0);
  await founder.button("Engeli kaldır").click();
  await founder.button("Engelle").waitFor();
  await founder.open("/yonetim/forum/");
  await founder.fill("[name=username]", username(APPLICANT));
  await founder.button("Moderatör ekle").click();
  await founder.getByText("Moderatör eklendi").waitFor();
  await applicant.open(at.topic);
  await applicant.button("Konuyu yönet").click();
  await applicant.locator("dialog[open] button.btn-primary").click();
  await until(() => sql(`select pinned from public.topics where slug = '${at.topic.split("/")[3]}'`) === "t", "the topic is pinned");
});

step("no page is wider than a phone", async () => {
  for (const url of ["/", "/firsatlar/", "/startuplar/", "/ekip/", "/ekip/kisiler/", "/forum/", "/forum/konular/", at.topic, at.startup, "/etkinlikler/", "/calisma-alani/", work(), "/ayarlar/hesap/", "/bildirimler/", "/gizlilik/"]) {
    await applicant.open(url);
    assert.equal(await applicant.evaluate(() => document.documentElement.scrollWidth), 390, url);
  }
});

step("no accessibility faults (WCAG 2.1 AA)", async () => {
  const open = ["/", "/firsatlar/", "/firsatlar/1812-bigg-yatirim/", "/startuplar/", at.startup, "/ekip/", at.role, "/forum/", "/forum/konular/", at.topic, "/etkinlikler/", "/fikir-atolyesi/"];
  const own = [work(), `${work()}takvim/`, `${work()}mesajlar/`, "/calisma-alani/", "/ayarlar/", "/ayarlar/tercihler/", "/ayarlar/hesap/", "/bildirimler/", at.application, "/forum/yeni/", "/startuplar/yeni/", "/yonetim/", "/yonetim/firsatlar/", "/yonetim/forum/"];
  for (const [page, urls] of [[visitor, [...open, "/giris/", "/kayit/", "/sifre-sifirla/", "/gizlilik/"]], [founder, own], [applicant, [at.topic, at.startup, work()]]]) for (const url of urls) {
    await page.open(url);
    await page.evaluate(AXE);
    const faults = await page.evaluate(async () => (await window.axe.run({ runOnly: ["wcag2a", "wcag2aa", "wcag21aa"] })).violations.map((v) => `${v.id}: ${v.nodes[0].html.slice(0, 160)}`));
    assert.deepEqual(faults, [], url);
  }
});

step("a forgotten password is replaced, and other sessions end", async () => {
  await visitor.open("/giris/");
  await visitor.fill("#email", APPLICANT);
  await visitor.fill("[name=password]", "yanlis-1234");
  await visitor.send();
  await visitor.getByText("E-posta veya şifre yanlış").waitFor();
  assert.equal(await visitor.inputValue("#email"), APPLICANT);
  await visitor.open("/sifre-sifirla/");
  await visitor.fill("#email", APPLICANT);
  await visitor.send();
  await visitor.goto(await mailLink(APPLICANT, /sıfırla/i));
  await visitor.waitForURL("**/sifre-sifirla/yeni/");
  await visitor.main.locator("input[type=password]").first().fill("yeni-parola-1");
  await visitor.send();
  await visitor.waitForURL((url) => !url.pathname.startsWith("/sifre-sifirla"));
  await applicant.open("/ayarlar/");
  assert.ok(applicant.url().includes("/giris/"));
  await applicant.fill("#email", APPLICANT);
  await applicant.fill("[name=password]", "yeni-parola-1");
  await applicant.send();
  await applicant.waitForURL("**/ayarlar/");
});

step("a new e-mail address needs a yes from both addresses", async () => {
  const next = `yeni-${APPLICANT}`, now = () => sql(`select email from auth.users where email in ('${APPLICANT}', '${next}')`);
  await applicant.open("/ayarlar/hesap/");
  await applicant.button("E-postayı değiştir").click();
  await applicant.main.locator("input[type=email]").fill(next);
  await applicant.main.locator("input[type=password]").first().fill("yeni-parola-1");
  await applicant.send();
  for (const [address, result] of [[next, APPLICANT], [APPLICANT, next]]) {
    await applicant.goto(await mailLink(address, /yeni e-posta/i));
    const yes = applicant.main.locator("button.btn-primary");
    if (await yes.count()) await yes.click();
    await applicant.waitForTimeout(1000);
    assert.equal(now(), result);
  }
});

step("leaving a team, deleting an account and deleting a startup", async () => {
  await applicant.open(work());
  await applicant.button("Ekipten ayrıl").click();
  await applicant.agree();
  await until(async () => (await applicant.request.get(work())).status() === 404, "the workspace closes");
  await applicant.open("/ayarlar/hesap/");
  await applicant.button("Hesabımı silmek istiyorum").click();
  await applicant.main.locator("[name=password]").last().fill("yeni-parola-1");
  await applicant.locator("[name=sure]").check();
  await applicant.button("Hesabı kalıcı olarak sil").click();
  await applicant.getByText("Hesabın silindi").waitFor();
  await visitor.open(at.topic);
  await visitor.see("Silinmiş üye");
  await founder.open(`${at.startup}duzenle/`);
  await founder.button(/sil/i).first().click();
  await founder.agree();
  await founder.waitForURL(`${BASE}/startuplar/`);
  assert.equal((await visitor.request.get(at.startup)).status(), 404);
});

step("no script failed or was refused along the way", () => {
  assert.deepEqual([...visitor.faults, ...founder.faults, ...applicant.faults], []);
});
