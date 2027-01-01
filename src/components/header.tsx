"use client";
import Link from "@/components/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Bell, Menu, X } from "lucide-react";
import { openNote, readAll, signOut } from "@/app/actions/account";
import { fmtAgo } from "@/lib/format";
import { noteText, type Note } from "@/lib/notifications";
import { useT } from "./i18n";
import { changeLanguage } from "./language-wave";
import { useLeaving } from "./navigation";
import { QuickSearch } from "./quick-search";
import { Mark, Wordmark } from "./logo";

function useMenu(path: string) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(path);
  if (at !== path) { setAt(path); setOpen(false); }
  useEffect(() => {
    if (!open) return;
    const out = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); ref.current?.querySelector("button")?.focus(); } };
    document.addEventListener("pointerdown", out);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", out); document.removeEventListener("keydown", esc); };
  }, [open]);
  return [ref, open, setOpen] as const;
}

// The panels are white also where the header lies on the dark stage and writes in white.
const panel = "absolute right-0 top-full z-40 mt-2 rounded-2xl border border-line bg-white text-ink [&_:focus-visible]:outline-accent shadow-[0_12px_32px_-12px_rgb(10_17_64/0.35)]";
const item = "block w-full px-4 py-2.5 text-left text-[0.94rem] hover:bg-wash";

export function Header({ viewer, notes, unread, avatar }: {
  viewer: { username: string; full_name: string; isAdmin: boolean } | null;
  notes: Note[]; unread: number; avatar: React.ReactNode;
}) {
  const { lang, t } = useT();
  const path = usePathname(), leaving = useLeaving();
  // The menu answers a press at once, before the page is here.
  const at = leaving?.path ?? path;
  const router = useRouter();
  const [navRef, navOpen, setNav] = useMenu(at);
  const [bellRef, bellOpen, setBell] = useMenu(at);
  const [accountRef, accountOpen, setAccount] = useMenu(at);
  const [, start] = useTransition();
  const [top, setTop] = useState(true);
  useEffect(() => {
    const on = () => setTop(scrollY < 24);
    on();
    addEventListener("scroll", on, { passive: true });
    return () => removeEventListener("scroll", on);
  }, []);
  // On the home page the header floats over the stage until the page moves.
  const over = path === "/" && at === "/" && top && !navOpen;
  const links = [
    ["/firsatlar/", t("Fırsatlar", "Opportunities")],
    ["/startuplar/", t("Startup'lar", "Startups")],
    ["/ekip/", t("Ekip bul", "Find a team")],
    ["/forum/", t("Forum", "Forum")],
  ];
  const glass = over ? "text-white hover:bg-white/15 hover:text-white" : "";
  const back = path.startsWith("/giris") || path.startsWith("/kayit") ? "" : `?sonra=${encodeURIComponent(path)}`;

  return (
    <header className={`sticky top-0 z-30 border-b transition-colors duration-300 ${over ? "on-dark border-transparent text-white" : "border-line bg-white/90 text-ink backdrop-blur-md"}`}>
      <div className="wrap flex h-[4.25rem] items-center gap-4">
        <Link href="/" aria-label={t("Infellas ana sayfa", "Infellas home")} className="flex items-center gap-2.5">
          <Mark className="h-8" /><Wordmark className="hidden h-[1.15rem] min-[440px]:block" />
        </Link>
        <nav aria-label={t("Ana menü", "Main menu")} className="ml-5 hidden h-full gap-0.5 lg:flex">
          {links.map(([href, label]) => (
            <Link key={href} href={href} aria-current={at.startsWith(href) ? "page" : undefined}
              className={`my-auto inline-flex h-10 items-center rounded-full px-4 font-semibold transition-colors ${over ? "text-white hover:bg-white/15" : "text-ink-2 hover:bg-wash hover:text-ink aria-[current=page]:bg-wash aria-[current=page]:text-ink"}`}>{label}</Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1.5">
          <QuickSearch glass={glass} />
          <button type="button" className={`icon-btn text-[0.86rem] font-bold ${glass}`} lang={lang === "tr" ? "en" : "tr"}
            onClick={e => void changeLanguage(lang === "tr" ? "en" : "tr", e.currentTarget)}>
            {lang === "tr" ? "EN" : "TR"}<span className="sr-only">, {lang === "tr" ? "Switch to English" : "Türkçeye geç"}</span>
          </button>
          {viewer ? (
            <>
              <div ref={bellRef} className="sm:relative">
                <button type="button" className={`icon-btn relative ${glass}`} aria-expanded={bellOpen} onClick={() => setBell(!bellOpen)}
                  aria-label={unread ? t(`Bildirimler, ${unread} okunmamış`, `Notifications, ${unread} unread`) : t("Bildirimler", "Notifications")}>
                  <Bell size={20} />
                  {unread > 0 && <span className="absolute top-0.5 right-0 min-w-[1.15rem] rounded-full bg-nar px-1 text-center text-[0.7rem] leading-[1.15rem] font-semibold text-white">{unread > 99 ? "99+" : unread}</span>}
                </button>
                {bellOpen && (
                  <div className={`${panel} right-2 left-2 sm:right-0 sm:left-auto sm:w-[23rem]`}>
                    <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
                      <strong>{t("Bildirimler", "Notifications")}</strong>
                      {unread > 0 && <button type="button" className="btn-text" onClick={() => start(async () => { await readAll(); router.refresh(); })}>{t("Hepsini okundu say", "Mark all as read")}</button>}
                    </div>
                    {notes.length === 0 && <p className="px-4 py-6 text-ink-2">{t("Henüz bildirimin yok.", "You have no notifications yet.")}</p>}
                    <ul className="max-h-[60vh] overflow-y-auto">
                      {notes.map((n) => (
                        <li key={n.id}>
                          <button type="button" className={`${item} flex gap-3`} onClick={() => start(async () => { await openNote(n.id); setBell(false); router.push(n.url); router.refresh(); })}>
                            <span aria-hidden="true" className={`mt-2 size-2 shrink-0 rounded-full ${n.read_at ? "bg-transparent" : "bg-accent"}`} />
                            <span className={n.read_at ? "text-ink-2" : "font-medium"}>
                              {noteText(n, lang)}
                              {!n.read_at && <span className="sr-only"> ({t("okunmadı", "unread")})</span>}
                              <span className="meta block font-normal" suppressHydrationWarning>{fmtAgo(n.created_at, lang)}</span>
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                    <Link href="/bildirimler/" className="block border-t border-line px-4 py-2.5 text-center font-medium text-accent hover:bg-wash">{t("Tüm bildirimler", "All notifications")}</Link>
                  </div>
                )}
              </div>
              <div ref={accountRef} className="relative">
                <button type="button" className="flex size-10 items-center justify-center rounded-full" aria-expanded={accountOpen} onClick={() => setAccount(!accountOpen)}>{avatar}<span className="sr-only">{t("Hesap menüsü", "Account menu")}</span></button>
                {accountOpen && (
                  <div className={`${panel} w-56 overflow-hidden py-1.5`}>
                    <p className="truncate px-4 pt-1.5 pb-2 font-semibold">{viewer.full_name}</p>
                    <Link className={item} href={`/uye/${viewer.username}/`}>{t("Profil", "Profile")}</Link>
                    <Link className={item} href="/calisma-alani/">{t("Çalışma alanı", "Workspace")}</Link>
                    <Link className={item} href="/ayarlar/">{t("Ayarlar", "Settings")}</Link>
                    {viewer.isAdmin && <Link className={item} href="/yonetim/">{t("Yönetim paneli", "Admin panel")}</Link>}
                    <button type="button" className={`${item} border-t border-line`} onClick={() => start(async () => { await signOut(); router.push("/"); router.refresh(); })}>{t("Çıkış yap", "Sign out")}</button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <Link href={`/giris/${back}`} className={`btn-text px-2 text-[0.94rem] ${over ? "text-white hover:text-white" : ""}`}>{t("Giriş yap", "Sign in")}</Link>
              <Link href={`/kayit/${back}`} className={`btn hidden sm:inline-flex ${over ? "btn-light" : "btn-primary"}`}>{t("Hesap aç", "Sign up")}</Link>
            </>
          )}
          <div ref={navRef} className="lg:hidden">
            <button type="button" className={`icon-btn ${glass}`} aria-expanded={navOpen} aria-label={t("Menü", "Menu")} onClick={() => setNav(!navOpen)}>{navOpen ? <X size={22} /> : <Menu size={22} />}</button>
            {navOpen && (
              <nav aria-label={t("Ana menü", "Main menu")} className="absolute inset-x-0 top-full border-b border-line bg-white py-2 shadow-lg">
                {[...links, ["/etkinlikler/", t("Etkinlikler", "Events")]].map(([href, label]) => (
                  <Link key={href} href={href} aria-current={at.startsWith(href) ? "page" : undefined} className="block px-4 py-3 text-[1.05rem] font-medium aria-[current=page]:bg-wash sm:px-6">{label}</Link>
                ))}
                {!viewer && <Link href="/kayit/" className="block px-4 py-3 text-[1.05rem] font-medium sm:hidden">{t("Hesap aç", "Sign up")}</Link>}
              </nav>
            )}
          </div>
        </div>
      </div>
      {leaving && <span aria-hidden="true" className="on-its-way" />}
    </header>
  );
}
