import { ART, TALL } from "@/lib/art";
import "./opening.css";

/*
 * The two views of the logo are photographs of the real one in scene.ts, taken from where it rests on a wide and on a
 * tall screen, so the last frame of the opening is the first frame of the stage. The lines run through the middle of
 * its pipes. All of it is measured in a box 1000 high.
 */
const VIEWS = {
  wide: {
    width: 842.7, base: 157, pipe: 240, body: { x: 22.4, y: 0.8, width: 820.3, height: 999.2 }, dot: { x: 0.0, y: 0.0, width: 243.6, height: 242.8 },
    stem: "M156 719L136 399", bar: "M454 469L718 469",
    hook: "M156 719L162 750L173 780L190 807L212 832L238 852L268 867L299 876L332 879L363 876L394 867L420 852L444 832L462 807L474 780L480 750L480 719L474 661L468 603L462 546L456 489L451 434L445 379L440 325L434 271L434 250L436 230L441 210L450 191L460 174L474 158L490 144L507 133L527 124L547 117L569 113L592 112L686 112",
  },
  tall: {
    width: 779.4, base: 113, pipe: 227, body: { x: 0.0, y: 0.0, width: 779.4, height: 1000.0 }, dot: { x: 15.6, y: 0.0, width: 231.0, height: 231.0 },
    stem: "M113 722L122 398", bar: "M418 469L669 469",
    hook: "M113 722L115 752L123 782L136 810L155 834L178 854L204 869L233 878L264 881L294 878L323 869L350 854L373 834L392 810L407 782L416 752L418 722L418 663L418 604L418 547L418 490L418 434L418 378L418 323L417 268L419 247L423 226L430 205L440 186L452 168L466 152L482 138L500 126L520 117L540 110L562 106L583 105L674 105",
  },
};

function Logo({ view }: { view: keyof typeof VIEWS }) {
  const v = VIEWS[view], mask = `opening-${view}`;
  return (
    <svg className={`opening-${view}`} viewBox={`0 0 ${v.width} 1000`}>
      <mask id={mask} maskUnits="userSpaceOnUse" x="-20" y="-20" width={v.width + 40} height="1040">
        <g fill="none" stroke="#fff" strokeLinecap="round" strokeWidth={v.pipe}>
          <path className="opening-stem" pathLength="1" d={v.stem} />
          <path className="opening-hook" pathLength="1" d={v.hook} />
          <path className="opening-bar" pathLength="1" d={v.bar} />
        </g>
      </mask>
      <ellipse className="opening-shadow" cx={v.base} cy="985" rx="120" ry="17" fill="#0a1140" />
      <image href={`${ART}/open/${view}-body.avif`} {...v.body} mask={`url(#${mask})`} />
      <image className="opening-dot" href={`${ART}/open/${view}-head.avif`} {...v.dot} />
    </svg>
  );
}

/**
 * Plays once, on the first visit: the dot falls and bounces, the "if" grows out of the place it hit and catches it, and
 * the logo moves to its place on the stage. Everything runs in CSS from the first paint, so it needs no script to start
 * or to end. HeroStage only holds the last step until the live stage is ready, and ends it early when someone presses.
 */
export function Opening({ onEnd, ref }: { onEnd: () => void; ref: React.Ref<HTMLDivElement> }) {
  const first = (view: keyof typeof VIEWS, part: string, media: string) => <link rel="preload" as="image" type="image/avif" fetchPriority="high" media={media} href={`${ART}/open/${view}-${part}.avif`} />;
  return (
    <>
      {first("tall", "body", TALL)}{first("tall", "head", TALL)}{first("wide", "body", `not all and ${TALL}`)}{first("wide", "head", `not all and ${TALL}`)}
      <div ref={ref} className="opening hero-art" aria-hidden="true">
        <div className="opening-ground" onAnimationEnd={onEnd} />
        <div className="opening-logo"><Logo view="wide" /><Logo view="tall" /></div>
      </div>
      <div className="opening-press" aria-hidden="true" />
    </>
  );
}
