const easing = "cubic-bezier(0.22, 0.9, 0.24, 1)"; // --ease-turn in globals.css

/**
 * The entrance of a page that was reached by a link: its wall opens upwards, the title comes up from behind its own
 * baseline and everything else on the screen follows from below, in reading order. Works on any page: it walks down
 * to blocks that are small enough to move as one piece. With `still`, the wall is already moving on its own.
 */
export function arrive(main: HTMLElement, still: boolean) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  let turn = 0;
  const from = (el: Element, start: Keyframe, duration: number, end: Keyframe = {}) =>
    el.animate([{ ...start, offset: 0 }, { ...end, offset: 1 }], { duration, easing, delay: Math.min(turn++ * 35, 380), fill: "backwards" });
  const walk = (parent: Element) => {
    for (const el of parent.children) {
      const { top, bottom, width, height } = el.getBoundingClientRect();
      if (width < 4 || height < 4 || top > innerHeight || bottom < 0) continue;
      if (el.ariaHidden && getComputedStyle(el).position === "absolute") continue;
      // The words on the home page's stage have an entrance of their own.
      if (el.matches(".hero")) { from(el, { opacity: 0 }, 300); continue; }
      const titled = el.querySelector("h1"), tall = height > innerHeight * 0.4;
      if (el.matches("h1")) from(el, { translate: "0 100%", clipPath: "inset(-20% 0 120% 0)" }, 750, { clipPath: "inset(-20% 0 -20% 0)" });
      else if (el.matches("[data-tilt]")) from(el, { opacity: 0, rotate: "-14deg", scale: "0.8" }, 850);
      else if (el.matches(".wall") && (titled || tall)) {
        if (!still) from(el, { clipPath: "inset(100% 0 0 0)" }, 620, { clipPath: "inset(0 0 0 0)" });
        walk(el);
      } else if (el.children.length && (titled || tall || el.matches("ul, ol"))) walk(el);
      else from(el, { opacity: 0, translate: "0 2.25rem" }, 680);
    }
  };
  walk(main);
}
