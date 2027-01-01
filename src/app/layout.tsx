import type { Metadata } from "next";
import localFont from "next/font/local";
import Link from "@/components/link";
import { Header } from "@/components/header";
import { LangProvider } from "@/components/i18n";
import { Live } from "@/components/live";
import { Wordmark } from "@/components/logo";
import { Main, Navigation, SmoothScroll } from "@/components/navigation";
import { Avatar } from "@/components/ui";
import { SHARE_IMAGE } from "@/lib/art";
import { siteUrl } from "@/lib/format";
import { getT } from "@/lib/i18n";
import { getNotes, getViewer } from "@/lib/viewer";
import "./globals.css";

const font = localFont({ src: "../fonts/infellas-sans.woff2", weight: "400 700", variable: "--font-main", display: "swap", declarations: [{ prop: "font-stretch", value: "100% 125%" }] });
/** Latin letters that neither Turkish nor English uses. Only fetched by a page that has one. */
const rare = localFont({
  src: "../fonts/infellas-sans-ext.woff2", weight: "400 700", variable: "--font-rare", display: "swap", preload: false, adjustFontFallback: false,
  declarations: [{ prop: "font-stretch", value: "100% 125%" }, { prop: "unicode-range", value: "U+0100-011D, U+0120-012F, U+0132-015D, U+0160-024F, U+0259, U+1E00-1EFF, U+20A0-20AB, U+20AD-20B9, U+20BB-20C0, U+2113" }],
});

export async function generateMetadata(): Promise<Metadata> {
  const { lang, t } = await getT();
  const description = t(
    "Öğrenci kurucular için yarışma ve destekler, startup tanıtımı, ekip bulma, forum ve ortak çalışma alanı.",
    "Competitions and grants, startup pages, team finding, a forum and a shared workspace for student founders.",
  );
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: `Infellas: ${t("fırsatlar, ekip ve çalışma alanı", "opportunities, teams and workspace")}`, template: "%s | Infellas" },
    description,
    alternates: { canonical: "./" }, // the page itself, without filters and other additions to its address
    openGraph: { siteName: "Infellas", type: "website", locale: lang === "tr" ? "tr_TR" : "en_US", images: [SHARE_IMAGE] },
    twitter: { card: "summary_large_image" },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [viewer, { lang, t }, { notes, unread }] = await Promise.all([getViewer(), getT(), getNotes()]);

  return (
    <html lang={lang} className={`${font.variable} ${rare.variable}`}>
      <body className="flex min-h-dvh flex-col">
        <SmoothScroll />
        <Navigation><LangProvider lang={lang}>
          <a href="#icerik" className="sr-only z-50 rounded-full bg-white px-4 py-2 font-semibold text-ink shadow-lg focus:not-sr-only focus:fixed focus:top-3 focus:left-3">{t("İçeriğe geç", "Skip to content")}</a>
          <Header viewer={viewer && { username: viewer.username, full_name: viewer.full_name, isAdmin: viewer.isAdmin }}
            notes={notes} unread={unread} avatar={viewer && <Avatar person={viewer} size={34} />} />
          {viewer && <Live table="notifications" filter={`user_id=eq.${viewer.id}`} />}
          {viewer?.isBlocked && (
            <p role="status" className="bg-warn-wash px-4 py-2.5 text-center text-[0.92rem] text-warn">
              {t("Hesabın engellendi. Siteyi okuyabilir, kendi içeriğini ve hesabını silebilirsin.", "Your account is blocked. You can read the site and delete your own content and account.")}
            </p>
          )}
          <Main>{children}</Main>
          <footer className="on-dark mt-28 overflow-hidden bg-navy text-white">
            <div className="wrap grid gap-x-16 gap-y-10 pt-16 sm:grid-cols-[1fr_auto_auto]">
              <p className="max-w-[24ch] text-[1.5rem] leading-[1.15] font-[650] [font-stretch:118%]">{t("Fırsat, ekip ve çalışma alanı tek hesapta.", "Opportunities, a team and a workspace in one account.")}</p>
              <ul className="space-y-2.5 font-medium text-white/80 [&_a:hover]:text-white [&_a:hover]:underline">
                <li><Link href="/firsatlar/">{t("Fırsatlar", "Opportunities")}</Link></li>
                <li><Link href="/etkinlikler/">{t("Etkinlikler", "Events")}</Link></li>
                <li><Link href="/fikir-atolyesi/">{t("Fikir Atölyesi", "Idea Studio")}</Link></li>
                <li><Link href="/startuplar/">{t("Startup'lar", "Startups")}</Link></li>
              </ul>
              <ul className="space-y-2.5 font-medium text-white/80 [&_a:hover]:text-white [&_a:hover]:underline">
                <li><Link href="/ekip/">{t("Ekip bul", "Find a team")}</Link></li>
                <li><Link href="/forum/">Forum</Link></li>
                <li><Link href="/gizlilik/">{t("Gizlilik politikası", "Privacy policy")}</Link></li>
              </ul>
            </div>
            <div className="wrap mt-14"><Wordmark className="-mb-[3.4%] block w-full text-white/95" /></div>
          </footer>
        </LangProvider></Navigation>
      </body>
    </html>
  );
}
