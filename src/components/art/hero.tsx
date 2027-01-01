"use client";
import { useEffect, useRef, useState } from "react";
import { ART, TALL } from "@/lib/art";
import { OPENING_COOKIE, visit } from "@/lib/visit";
import { Opening } from "./opening";
import type { Stage } from "./scene";

// A browser that blocks storage throws on access: the stage is then tried on every visit.
const still = {
  get: () => { try { return sessionStorage.getItem("still"); } catch { return null; } },
  set: () => { try { sessionStorage.setItem("still", "1"); } catch { /* Nothing to remember. */ } },
};

/** Whether a graphics card draws the stage. Without one a single frame can hold the whole page for seconds. */
function accelerated() {
  const gl = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true });
  if (!gl) return false;
  // Not every browser counts a renderer without a card as slow, but it does give its name.
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  return !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
}

// Moments of the opening, as in opening.css: the logo starts to move, it lands, and the longest wait for the stage after that.
const MOVE = 1300, LAND = 1900, PATIENCE = 900;

/**
 * The live stage. A still picture is shown first, and stays for anyone who prefers less motion or saves data.
 * With `opening` it starts with the short film of the logo being drawn. `children` lie between the stage and the words.
 */
export function HeroStage({ opening = false, children }: { opening?: boolean; children?: React.ReactNode }) {
  const stage = useRef<Stage | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const film = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(false);
  const [playing, setPlaying] = useState(() => opening && !visit.started);
  useEffect(() => {
    const saves = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const layer = film.current, timers: ReturnType<typeof setTimeout>[] = [];
    // How far the film is. It runs from the first paint, so on a slow phone it can be over before this script arrives.
    const played = () => Number(layer?.querySelector(".opening-logo")?.getAnimations()[0]?.currentTime ?? Infinity);
    const now = played(), wanted = !saves && !still.get() && !reduced.matches;
    /** The stage takes the logo over, unless it is too late to aim for the place where the stage puts it. */
    const held = wanted && now < MOVE;
    let gone = false, opened = !held;
    const open = (on: "live" | "still") => {
      if (opened || gone) return;
      opened = true;
      layer!.dataset.go = on;
      stage.current?.wave();
    };
    const skip = (event: Event) => {
      if (!layer || layer.dataset.skip !== undefined) return;
      event.stopPropagation();
      layer.dataset.skip = "";
      layer.animate({ opacity: [1, 0] }, { duration: 220, fill: "forwards" }).finished.then(() => setPlaying(false), () => {});
    };
    const press = layer?.nextElementSibling;
    if (layer) {
      document.cookie = `${OPENING_COOKIE}=1; path=/; max-age=31536000; samesite=lax`;
      if (now === Infinity) timers.push(setTimeout(() => setPlaying(false)));
      press?.addEventListener("pointerdown", skip);
      addEventListener("keydown", skip);
      if (held) {
        layer.dataset.live = "";
        timers.push(setTimeout(open, LAND + PATIENCE - now, "still"));
      }
    }
    const stop = () => {
      stage.current?.destroy();
      stage.current = null;
    };
    const update = async () => {
      if (reduced.matches) {
        stop();
        setLive(false);
        return;
      }
      if (!stage.current && !accelerated()) return still.set();
      try {
        const { mountStage } = await import("./scene");
        if (gone || reduced.matches || stage.current || !canvas.current) return;
        stage.current = mountStage(canvas.current, {
          calm: held && !opened,
          onReady: () => {
            setLive(true);
            // The canvas fades in under the ground first.
            if (held) timers.push(setTimeout(open, Math.max(220, LAND - played()), "live"));
          },
          onSlow: () => {
            // Remembered for this tab, so a slow machine does not stall again on every visit.
            still.set();
            setLive(false);
            stop();
          },
        });
      } catch { /* No WebGL: the picture stays. */ }
    };
    const element = canvas.current;
    const lost = (event: Event) => {
      event.preventDefault();
      stop();
      setLive(false);
    };
    element?.addEventListener("webglcontextlost", lost);
    element?.addEventListener("webglcontextrestored", update);
    let idle = 0;
    if (held) {
      // Building the stage keeps the main thread busy. The film draws there until the logo moves, and needs it no more after that.
      import("./scene").catch(() => {});
      timers.push(setTimeout(update, MOVE - now + 50));
    } else if (wanted || reduced.matches) {
      // The picture is already there, so the stage waits until the page has nothing better to do.
      if ("requestIdleCallback" in window) idle = requestIdleCallback(update, { timeout: 1200 });
      else timers.push(setTimeout(update, 200));
    }
    if (!saves && !still.get()) reduced.addEventListener("change", update);
    return () => {
      gone = true;
      for (const timer of timers) clearTimeout(timer);
      if (idle) cancelIdleCallback(idle);
      press?.removeEventListener("pointerdown", skip);
      removeEventListener("keydown", skip);
      reduced.removeEventListener("change", update);
      element?.removeEventListener("webglcontextlost", lost);
      element?.removeEventListener("webglcontextrestored", update);
      stop();
    };
  }, []);
  // The film has ended and its logo is gone: the one on the stage may move from here.
  useEffect(() => { if (!playing) stage.current?.wake(); }, [playing, live]);
  return (
    <>
      <div aria-hidden="true" className="hero-art -z-10 overflow-hidden bg-deep">
        <picture>
          <source media={TALL} type="image/avif" srcSet={[1365, 2100, 2730].map((w) => `${ART}/stage-tall-${w}.avif ${w}w`).join(", ")} sizes="105vh" />
          <source media={TALL} type="image/webp" srcSet={`${ART}/stage-tall.webp`} />
          <source type="image/avif" srcSet={[1920, 2880, 3840].map((w) => `${ART}/hero-${w}.avif ${w}w`).join(", ")} sizes="max(100vw, 192vh)" />
          <img src={`${ART}/hero.webp`} alt="" fetchPriority="high" className={`absolute inset-0 size-full object-cover ${live ? "" : "stage-poster"}`} />
        </picture>
        <canvas ref={canvas} className={`absolute inset-0 size-full ${live ? "opacity-100 motion-safe:transition-opacity motion-safe:duration-200" : "opacity-0"}`} />
      </div>
      {children}
      {playing && <Opening ref={film} onEnd={() => setPlaying(false)} />}
    </>
  );
}
