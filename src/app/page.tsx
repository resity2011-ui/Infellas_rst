import { cookies } from "next/headers";
import { Suspense } from "react";
import { Explore } from "@/components/home/explore";
import { SavedSearches } from "@/components/saved-searches";
import Link from "@/components/link";
import { ArrowRight } from "lucide-react";
import { Cover, Icon3D, wallStyle } from "@/components/art/art";
import { HeroStage } from "@/components/art/hero";
import { DeadlineDial } from "@/components/home/dial";
import { Story, type Step } from "@/components/home/story";
import { EventCard, RoleCard, StartupCard } from "@/components/rows";
import { TOPIC_COLUMNS, TopicRow } from "@/components/topic-list";
import { one, type Query } from "@/components/ui";
import { forumArt, KIND_ART, opportunityArt, type Art } from "@/lib/art";
import { daysUntil, fmtDate, inDays, today } from "@/lib/format";
import { getT } from "@/lib/i18n";
import { pick, type Label } from "@/lib/lang";
import { APPLICATION_STATUS, OPPORTUNITY_KINDS, ROLE_KINDS, STAGES, WORK_MODES } from "@/lib/options";
import { db } from "@/lib/supabase/server";
import { OPENING_COOKIE } from "@/lib/visit";

const Head = ({ title, href, more }: { title: string; href: string; more: string }) => (
  <div className="mb-9 flex flex-wrap items-end justify-between gap-x-8 gap-y-3"><h2 className="display text-[clamp(1.9rem,4.4vw,3.5rem)] leading-[1.04]">{title}</h2><Link className="btn" href={href}>{more}<ArrowRight size={17} aria-hidden="true" /></Link></div>
);

const SKILLS: { label: Label; art: Art }[] = [
  { label: ["Yazılım", "Software"], art: { wall: "navy", icon: "code-xml" } },
  { label: ["Tasarım", "Design"], art: { wall: "cobalt", icon: "shapes" } },
  { label: ["Donanım", "Hardware"], art: { wall: "mercan", icon: "cpu" } },
  { label: ["Pazarlama", "Marketing"], art: { wall: "turq", icon: "megaphone" } },
  { label: ["Finans", "Finance"], art: { wall: "cobalt", icon: "trending-up" } },
  { label: ["Hukuk", "Law"], art: { wall: "navy", icon: "scale" } },
];

export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  const [{ t }, q, seen] = await Promise.all([getT(), searchParams, cookies()]);
  // Only on the first visit. `/?acilis=1` plays it again.
  const opening = one(q, "acilis") === "1" || (!seen.has(OPENING_COOKIE) && !one(q, "hesap"));
  return (
    <>
      {one(q, "hesap") === "silindi" && <p role="status" className="fixed inset-x-4 top-20 z-40 mx-auto w-fit rounded-xl bg-ok-wash px-5 py-3 font-medium text-ok shadow-lg">{t("Hesabın silindi.", "Your account was deleted.")}</p>}
      {/* Only the words can be selected: a drag on the stage plays with the logo. */}
      <section className="hero on-dark relative isolate select-none -mt-[calc(4.25rem+1px)] min-h-dvh overflow-hidden bg-deep text-white">
        <HeroStage opening={opening}>
          <div aria-hidden="true" className="hero-art pointer-events-none -z-10 bg-[linear-gradient(90deg,#1628a4f2_4%,#1628a4c4_36%,#1628a400_62%)] tall:bg-[linear-gradient(180deg,#1628a4_12%,#1628a4d9_36%,#1628a400_50%)]" />
        </HeroStage>
        <div className="wrap flex flex-col justify-start pt-24 pb-24 sm:pt-28 lg:justify-center lg:pt-24 tall:pb-6">
          <h1 className="rise select-text text-[clamp(3.9rem,10.6vw,9.6rem)] leading-[0.88] tracking-[-0.04em]">{t("Ya", "What if")}<br /><span className="whitespace-nowrap">{t("tutarsa", "it works")}<span className="hero-question ml-[0.085em] inline-block origin-bottom text-safran">?</span></span></h1>
          <p className="rise mt-6 max-w-[34ch] select-text text-[clamp(1rem,4.4vw,1.08rem)] leading-snug sm:text-[clamp(1.08rem,1.5vw,1.35rem)] font-medium text-white [animation-delay:0.12s]">
            {t("Öğrenci girişimcilerle tanış, fikrine uygun desteği bul ve ilk prototipini ekibinle geliştir.", "Meet student founders, find funding for your idea and build your first prototype together.")}
          </p>
          <div className="rise mt-7 flex flex-wrap gap-3 max-sm:gap-2 max-sm:[&>.btn]:px-[clamp(0.8rem,10vw-1.4rem,1.75rem)] max-sm:[&>.btn]:text-[0.94rem] sm:mt-8 [animation-delay:0.22s]">
            <Link className="btn btn-lg btn-light" href="/firsatlar/">{t("Fırsatlara bak", "See opportunities")}</Link>
            <Link className="btn btn-lg btn-ghost" href="/startuplar/yeni/">{t("Startup'ını ekle", "Add your startup")}</Link>
          </div>
        </div>
      </section>

      <Explore />

      <div className="wrap [&>section]:mt-12"><SavedSearches /></div>
      <Suspense fallback={<div className="wrap mt-16" role="status"><p className="meta">{t("Topluluk içerikleri yükleniyor…", "Loading community activity…")}</p></div>}>
        <CommunitySections />
      </Suspense>
    </>
  );
}

// Stream database-backed sections independently from the first two screens.
async function CommunitySections() {
  const [{ t, lang }, s] = await Promise.all([getT(), db()]);
  const [closing, startups, roles, topics, events, sections] = await Promise.all([
    s.from("opportunities").select("slug, name, organization, kind, deadline, checked_on").eq("published", true).gte("deadline", today()).lte("deadline", inDays(90)).order("deadline").order("name").limit(201).then((r) => r.data ?? []),
    s.from("startups").select("id, slug, name, tagline, field, stage, city, logo_path, cover_path, roles(slug, title, is_open)").order("created_at", { ascending: false }).limit(3).then((r) => r.data ?? []),
    s.from("roles").select("id, slug, title, kind, skills, work_mode, is_open, startups(name, slug, city, logo_path, tagline)").eq("is_open", true).order("created_at", { ascending: false }).limit(3).then((r) => r.data ?? []),
    s.from("topics").select(TOPIC_COLUMNS).order("last_post_at", { ascending: false }).limit(5).then((r) => r.data ?? []),
    s.from("events").select("id, slug, name, starts_at, online, place, attendee_count").gte("starts_at", new Date().toISOString()).order("starts_at").limit(3).then((r) => r.data ?? []),
    s.from("forums").select("id, slug, name_tr, name_en").is("parent_id", null).order("sort").then((r) => r.data ?? []),
  ]);
  const all = (o: Record<string, Label>, n = 9) => Object.values(o).slice(0, n).map((l) => pick(l, lang));
  const steps: Step[] = [
    { href: "/firsatlar/", action: t("Fırsatları incele", "Explore opportunities"), title: t("Fırsatını seç", "Pick your opportunity"), body: t("Yarışma, hibe, kuluçka ve teknoparklar son başvuru tarihine göre sıralı. Kaydettiğinin tarihi yaklaşınca haber veririz.", "Competitions, grants, incubators and technology parks, ordered by deadline. We remind you before a saved one closes."), art: KIND_ART.yarisma, labels: all(OPPORTUNITY_KINDS) },
    { href: "/fikir-atolyesi/", action: t("Fikir Atölyesi’nde taslak hazırla", "Draft in Idea Studio"), title: t("Startup'ını tanıt", "Present your startup"), body: t("Çözdüğün sorunu, çözümünü ve kimin için olduğunu yaz. Fikir aşamasındaysan da ekleyebilirsin.", "Write down the problem, your solution and who it is for. An idea is enough to start."), art: KIND_ART.kulucka, labels: all(STAGES) },
    { href: "/ekip/", action: t("Açık rolleri incele", "Browse open roles"), title: t("Açık rol yayımla", "Open a role"), body: t("Kimi aradığını, hangi becerilere ihtiyacın olduğunu ve nasıl çalışacağınızı söyle.", "Say who you are looking for, which skills you need and how you will work."), art: { wall: "turq", icon: "megaphone" }, labels: [...all(ROLE_KINDS), ...all(WORK_MODES)] },
    { href: "/ekip/gelen-basvurular/", action: t("Gelen başvurular", "Incoming applications"), title: t("Başvuranla konuş, kararını ver", "Talk to applicants, then decide"), body: t("Karar vermeden önce mesajlaşabilirsiniz. GitHub ve LinkedIn bağlantıları kabulden sonra açılır, aday isterse daha önce de gösterir.", "You can message each other before deciding. GitHub and LinkedIn links open once accepted, or earlier if the applicant chooses."), art: { wall: "mercan", icon: "handshake" }, labels: [pick(APPLICATION_STATUS.pending, lang), pick(APPLICATION_STATUS.accepted, lang)] },
    { href: "/calisma-alani/", action: t("Çalışma alanına git", "Open workspace"), title: t("Birlikte çalışın", "Work together"), body: t("Kabul ettiğin kişi ekibin çalışma alanına girer. Orayı yalnızca ekip görür.", "The person you accept joins the team's workspace. Only the team can see it."), art: { wall: "cobalt", icon: "kanban" }, labels: [t("Görevler", "Tasks"), t("Notlar", "Notes"), t("Takvim", "Calendar"), t("Dosyalar", "Files"), t("Mesajlar", "Messages")] },
  ];

  return (
    <>
      {closing.length > 0 && (
        <section aria-label={t("Son tarihi yaklaşan fırsatlar", "Opportunities closing soon")} className="wrap pt-24">
          <DeadlineDial truncated={closing.length > 200} all={closing.slice(0, 200).map((o) => daysUntil(o.deadline!))} items={closing.slice(0, 6).map((o) => ({ slug: o.slug, name: o.name, organization: o.organization, days: daysUntil(o.deadline!), date: fmtDate(o.deadline!, lang), checked: !!o.checked_on, art: opportunityArt(o.kind, o.slug) }))} />
        </section>
      )}

      <div className="wrap space-y-32 pt-32">
        <section><Story title={t("Fikirden ekibe beş adım", "Five steps from idea to team")} steps={steps} /></section>

        {startups.length > 0 && <section><Head title={t("Yeni startup'lar", "New startups")} href="/startuplar/" more={t("Tüm startup'lar", "All startups")} /><ul className="cards">{startups.map((x) => <StartupCard key={x.id} s={x} />)}</ul></section>}

        <section>
          <h2 className="display text-[clamp(1.9rem,4.4vw,3.5rem)] leading-[1.04]">{t("Ne yapabiliyorsun?", "What can you do?")}</h2>
          <p className="mt-3 max-w-[52ch] text-[1.08rem] text-ink-2">{t("Birini seç, o beceriyi arayan rolleri gör.", "Pick one to see the roles looking for it.")}</p>
          <ul className="mt-8 border-t border-line">
            {SKILLS.map(({ label, art }) => (
              <li key={label[1]} className="group relative border-b border-line">
                <Link href={`/ekip/?ara=${encodeURIComponent(pick(label, lang))}`} className="flex items-center justify-between gap-6 py-4 transition-[padding,color] duration-500 ease-turn group-hover:text-accent md:group-hover:pl-6">
                  <span className="display text-[clamp(2rem,6.4vw,4.8rem)] leading-[1.02]">{pick(label, lang)}</span>
                  <Cover art={art} seed={label[1]} iconClass="inset-0 m-auto h-full" className="aspect-[4/3] w-20 shrink-0 rounded-2xl transition-[opacity,transform] duration-500 ease-turn sm:w-28 md:w-40 md:-rotate-6 md:opacity-0 md:group-focus-within:rotate-0 md:group-focus-within:opacity-100 md:group-hover:rotate-0 md:group-hover:opacity-100" />
                </Link>
              </li>
            ))}
          </ul>
          {roles.length > 0 && <><div className="mt-16 mb-6 flex flex-wrap items-center justify-between gap-4"><h3 className="text-[1.5rem] [font-stretch:118%]">{t("Yeni açılan roller", "Newly opened roles")}</h3><Link className="btn" href="/ekip/">{t("Tüm roller", "All roles")}<ArrowRight size={17} aria-hidden="true" /></Link></div><ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{roles.map((r) => <RoleCard key={r.id} r={r} />)}</ul></>}
        </section>

        <section>
          <Head title={t("Takıldığın yeri foruma sor", "Stuck? Ask the forum")} href="/forum/" more={t("Foruma git", "Go to the forum")} />
          {!sections.length && <div className="grid gap-3 sm:grid-cols-2">
            {[
              ["/forum/konular/?durum=acik&tur=soru", t("Çözüm bekleyen sorular", "Questions to solve")],
              ["/forum/konular/?tur=tartisma", t("Tartışmaları keşfet", "Explore discussions")],
            ].map(([href, title]) => <Link key={href} href={href} className="flex items-center justify-between rounded-2xl bg-wash p-6 font-semibold hover:bg-accent-wash">{title}<ArrowRight size={18}/></Link>)}
          </div>}
          <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
            {sections.map((f) => (
              <li key={f.id} className="group relative">
                <Cover art={forumArt(f.slug)} seed={f.slug} iconClass="inset-x-0 top-[2%] mx-auto h-[72%]" className="aspect-[4/5] rounded-2xl">
                  <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(180deg,transparent_45%,rgb(5_8_40/0.72))]" />
                  <Link href={`/forum/bolum/${f.slug}/`} className="absolute inset-x-4 bottom-4 text-[1.05rem] leading-tight font-[680] text-white [font-stretch:110%] after:absolute after:-inset-x-4 after:-top-[20rem] after:-bottom-4">{lang === "tr" ? f.name_tr : f.name_en}</Link>
                </Cover>
              </li>
            ))}
          </ul>
          {topics.length > 0 && <ul className="rows mt-10">{topics.map((x) => <TopicRow key={x.id} x={x} board unread />)}</ul>}
        </section>

        {events.length > 0 && <section><Head title={t("Yaklaşan etkinlikler", "Upcoming events")} href="/etkinlikler/" more={t("Tüm etkinlikler", "All events")} /><ul className="cards">{events.map((e) => <EventCard key={e.id} e={e} />)}</ul></section>}

        <section className="wall on-dark group -mb-6 grid items-center gap-8 rounded-[2rem] px-7 py-12 text-white [background-size:60rem]! sm:[background-size:90rem]! sm:px-14 md:grid-cols-[1.4fr_1fr]" style={wallStyle("mercan", "son")}>
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,#b92d13_30%,#b92d1300_85%)]" />
          <div>
            <h2 className="display text-[clamp(1.9rem,4.4vw,3.5rem)] leading-[1.02]">{t("Fikrin tek başına kalmasın", "Your idea should not stay alone")}</h2>
            <p className="mt-4 max-w-[40ch] text-[1.08rem] text-white/90">{t("Hesap açmak ücretsiz. Startup'ını ekle, ilk rolünü bugün yayımla.", "An account is free. Add your startup and open your first role today.")}</p>
            <Link className="btn btn-lg btn-light mt-7" href="/kayit/">{t("Hesap aç", "Sign up")}</Link>
          </div>
          <Icon3D name="mark" className="mx-auto h-auto w-[min(100%,20rem)] max-md:hidden" />
        </section>
      </div>
    </>
  );
}
