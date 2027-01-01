import { ViewTransition } from "react";
import { ART, hash, WALLS, type Art, type Wall as WallName } from "@/lib/art";
import { imageUrl } from "@/lib/format";
import { Tilt } from "./tilt";

export const wallStyle = (wall: WallName, seed: string) => {
  const h = hash(seed);
  return { backgroundColor: WALLS[wall], backgroundImage: `var(--wall-${wall})`, backgroundPosition: `${h % 101}% ${(h >>> 8) % 101}%` };
};

/** Asks for the wall at the top of a page right away. The browser finds it in the stylesheet much later. Same files and widths as in globals.css. */
const WallFirst = ({ wall }: { wall: WallName }) => {
  const file = (w: number) => `${ART}/wall-${wall}-${w}.avif`;
  return (
    <>
      <link rel="preload" as="image" type="image/avif" fetchPriority="high" media="(max-width: 40rem)" href={file(2400)} />
      <link rel="preload" as="image" type="image/avif" fetchPriority="high" media="not all and (max-width: 40rem)" imageSrcSet={`${file(1600)} 1x, ${file(3200)} 2x`} />
    </>
  );
};

/** One of the rendered objects in public/art. `sizes` says how wide it is shown, so that a small one stays a small file. */
export const Icon3D = ({ name, className = "", eager, sizes = "22rem" }: { name: string; className?: string; eager?: boolean; sizes?: string }) => (
  <picture className="contents">
    <source className="hidden" type="image/avif" srcSet={`${ART}/i/${name}-s.avif 300w, ${ART}/i/${name}-l.avif 840w`} sizes={sizes} />
    <img src={`${ART}/i/${name}.webp`} alt="" width={420} height={420} loading={eager ? "eager" : "lazy"} decoding="async" className={`wall-object select-none ${className}`} />
  </picture>
);

/** Quiets the wall so that what stands on it reads first. */
const Veil = ({ wall }: { wall: WallName }) => <div aria-hidden="true" className="absolute inset-0" style={{ background: `radial-gradient(circle at 60% 45%, ${WALLS[wall]}a6, ${WALLS[wall]}4d)` }} />;

/** Only a press on the card itself, or going back, moves its picture. A menu link that leads to the same card does not. */
const TRAVEL = { link: "none", default: "cover" };

/** The picture of a card: the member's own image, or a wall crop that belongs to this item alone. With `name` it travels to the detail page. */
export function Cover({ art, seed, image, name, className = "", iconClass = "right-[4%] bottom-[-6%] h-[108%]", eager, small, children }: {
  art: Art; seed: string; image?: string | null; name?: string; className?: string; iconClass?: string; eager?: boolean; small?: boolean; children?: React.ReactNode;
}) {
  const picture = (
    <div data-cover={name} className={`wall on-dark ${className}`} style={image ? undefined : wallStyle(art.wall, seed)}>
      {image ? <img src={imageUrl(image)} alt="" loading={eager ? "eager" : "lazy"} className="absolute inset-0 size-full object-cover" /> : <><Veil wall={art.wall} /><Icon3D name={art.icon} eager={eager} sizes={small ? "5rem" : "23rem"} className={`absolute w-auto max-w-none ${iconClass}`} /></>}
      {children}
    </div>
  );
  return name ? <ViewTransition name={`cover-${name}`} share={TRAVEL} default="none">{picture}</ViewTransition> : picture;
}

/** The head of a page, standing in front of its wall. */
export function Band({ art, title, about, action, above, children, name, image, compact, seed = title }: {
  art: { wall: WallName; icon?: string }; title: React.ReactNode; about?: React.ReactNode; action?: React.ReactNode; above?: React.ReactNode; children?: React.ReactNode; name?: string; image?: string | null; compact?: boolean; seed?: unknown;
}) {
  const ground = WALLS[art.wall];
  const section = (
    <section className="wall on-dark text-white [background-size:80rem]! sm:[background-size:110rem]!" style={image ? { backgroundColor: ground } : wallStyle(art.wall, String(seed))}>
      {image ? <img src={imageUrl(image)} alt="" fetchPriority="high" className="absolute inset-0 size-full object-cover" /> : <WallFirst wall={art.wall} />}
      {/* The text always stands on the plain colour: below the picture on a phone, beside it on a wide screen. */}
      <div aria-hidden="true" className="absolute inset-0 sm:hidden" style={{ background: compact || !art.icon && !image ? `linear-gradient(90deg, ${ground} 30%, ${ground}66)` : `linear-gradient(180deg, ${ground}00 1rem, ${ground}f2 8.5rem)` }} />
      <div aria-hidden="true" className="absolute inset-0 max-sm:hidden" style={{ background: image ? `linear-gradient(90deg, ${ground}f2 0%, ${ground}cc 45%, ${ground}40 100%)` : `linear-gradient(90deg, ${ground} 8%, ${ground}d9 38%, ${ground}00 78%)` }} />
      <div className={`wrap relative flex items-center ${compact ? "min-h-[10rem] py-8 sm:min-h-[12rem]" : `min-h-[17rem] py-10 sm:min-h-[20rem] sm:py-12 ${art.icon || image ? "max-sm:pt-28" : ""}`}`}>
        <div className="relative z-10 w-full max-w-[44rem] sm:pr-[14rem] lg:max-w-[52rem]">
          {above}
          <h1 className="break-words">{title}</h1>
          {about && <div className="mt-3.5 max-w-[56ch] text-[1.04rem] text-white/95">{about}</div>}
          {action && <div className="mt-6 flex flex-wrap items-center gap-2.5">{action}</div>}
          {children}
        </div>
        {!image && art.icon && <Tilt className={`pointer-events-none absolute right-0 w-36 max-sm:top-0 sm:top-1/2 sm:right-2 sm:-translate-y-1/2 lg:right-10 ${compact ? "sm:w-[14rem]" : "sm:w-[21rem]"}`}><Icon3D name={art.icon} eager className="h-auto w-full" /></Tilt>}
      </div>
    </section>
  );
  return name ? <ViewTransition name={`cover-${name}`} share={TRAVEL} default="none">{section}</ViewTransition> : section;
}

/** A form or a quiet list on the left, and one tall picture that stays beside it on wide screens. */
export function Desk({ art, title, about, action, children, seed = title }: { art: Art; title: string; about?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; seed?: string }) {
  return (
    <div className="wrap grid gap-x-16 pt-8 lg:grid-cols-[minmax(0,1fr)_26rem] lg:pt-10">
      <div className="min-w-0">
        <div className="mb-9 flex items-center gap-5">
          <Cover art={art} seed={seed} eager iconClass="inset-0 m-auto h-[104%]" className="size-20 shrink-0 rounded-2xl lg:hidden" small />
          <div className="min-w-0 flex-1"><h1 className="text-[clamp(1.9rem,4vw,3rem)]">{title}</h1>{about && <p className="mt-2.5 max-w-[56ch] text-[1.03rem] text-ink-2">{about}</p>}</div>
        </div>
        {action && <div className="-mt-3 mb-8 flex flex-wrap gap-2.5">{action}</div>}
        {children}
      </div>
      <section aria-hidden="true" className="sticky top-[5.75rem] hidden h-[min(38rem,calc(100svh-7.5rem))] self-start lg:block">
        <div className="wall flex h-full items-center justify-center rounded-3xl [background-size:70rem]!" style={wallStyle(art.wall, seed)}>
          <Veil wall={art.wall} />
          <Tilt className="relative w-[82%]"><Icon3D name={art.icon} eager className="h-auto w-full" /></Tilt>
        </div>
      </section>
    </div>
  );
}
