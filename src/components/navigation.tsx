"use client";
import type Lenis from "lenis";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import { arrive } from "@/lib/arrive";
import { visit } from "@/lib/visit";

type Target = { path: string; card: boolean };
const Leaving = createContext<Target | null>(null);
/** The page that is being opened, from the press on its link until it is here. */
export const useLeaving = () => useContext(Leaving);

// How the next page is reached. Going back shows the page as it was left, and a card's picture brings its own movement.
let by: "link" | "card" | "back" = "link";
let scroll: Lenis | undefined;

/** The address inside the site that a press on this element leads to, or null when the browser should handle it. */
function destination(target: EventTarget | null) {
  const a = target instanceof Element ? target.closest<HTMLAnchorElement>("a[href]") : null;
  if (!a || a.origin !== location.origin || a.hasAttribute("download") || a.dataset.native !== undefined) return null;
  if (a.target && a.target !== "_self") return null;
  // A jump within the page needs no request.
  if (a.hash && a.pathname === location.pathname && a.search === location.search) return null;
  return a;
}
const address = (a: HTMLAnchorElement) => a.pathname + a.search + a.hash;

/** Whether the picture of this card travels to the page behind it: `Cover` and `Band` with the same name. */
const travels = (a: HTMLAnchorElement) => !!a.closest("li")?.querySelector(`[data-cover="${CSS.escape(a.pathname.split("/").at(-2) ?? "")}"]`);

/** Follows the site's links without a page load, and starts fetching a page when the pointer rests on its link. */
export function Navigation({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [to, setTo] = useState<Target | null>(null);
  useEffect(() => { visit.started = true; }, []);
  useEffect(() => {
    let resting: ReturnType<typeof setTimeout>;
    const saves = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    const click = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = destination(e.target);
      if (!a) return;
      e.preventDefault();
      clearTimeout(resting);
      by = travels(a) ? "card" : "link";
      setTo(a.pathname === location.pathname ? null : { path: a.pathname, card: by === "card" });
      start(() => router.push(address(a), { transitionTypes: [by] }));
    };
    const rest = (e: PointerEvent) => {
      clearTimeout(resting);
      const a = destination(e.target);
      if (!a || address(a) === location.pathname + location.search) return;
      resting = setTimeout(() => router.prefetch(address(a), { kind: "full" }), e.pointerType === "mouse" ? 90 : 0);
    };
    const back = () => { by = "back"; scroll?.reset(); };
    document.addEventListener("click", click);
    addEventListener("popstate", back);
    // A mouse announces itself by hovering, a finger only by touching.
    if (!saves) for (const type of ["pointerover", "pointerdown"] as const) document.addEventListener(type, rest, { passive: true });
    return () => {
      clearTimeout(resting);
      document.removeEventListener("click", click);
      removeEventListener("popstate", back);
      for (const type of ["pointerover", "pointerdown"] as const) document.removeEventListener(type, rest);
    };
  }, [router]);
  return <Leaving value={pending ? to : null}>{children}</Leaving>;
}

/** The part of the site that changes from page to page. It fades at the press, and the words of the next page rise into place. */
export function Main({ children }: { children: React.ReactNode }) {
  const path = usePathname(), leaving = useLeaving();
  const main = useRef<HTMLElement>(null), shown = useRef(path);
  useLayoutEffect(() => {
    if (shown.current === path) return;
    shown.current = path;
    // The new page starts where the router put it, not where the wheel was still heading on the last one.
    scroll?.reset();
    scroll?.resize();
    if (by !== "back") arrive(main.current!, by === "card");
    by = "link";
  }, [path]);
  return <main ref={main} id="icerik" tabIndex={-1} aria-busy={!!leaving} className={`flex-1 outline-none ${leaving ? leaving.card ? "leaving leaving-card" : "leaving" : ""}`}>{children}</main>;
}

/** Lets the page glide after a mouse wheel instead of jumping. A finger already scrolls that way. */
export function SmoothScroll() {
  useEffect(() => {
    if (!matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;
    let gone = false;
    import("lenis").then(({ default: Lenis }) => { if (!gone) scroll = new Lenis({ autoRaf: true, allowNestedScroll: true }); }, () => {});
    return () => { gone = true; scroll?.destroy(); scroll = undefined; };
  }, []);
  return null;
}
