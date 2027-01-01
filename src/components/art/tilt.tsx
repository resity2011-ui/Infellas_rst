"use client";
import { useEffect, useRef } from "react";

/** Turns its content towards the pointer while the pointer is over the surrounding section. */
export function Tilt({ children, className }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current, area = el?.closest("section");
    if (!el || !area || matchMedia("(prefers-reduced-motion: reduce), (hover: none)").matches) return;
    const inner = el.firstElementChild as HTMLElement;
    const move = (e: PointerEvent) => {
      const r = area.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      inner.style.transform = `perspective(700px) rotateY(${x * 34}deg) rotateX(${y * -26}deg) translate(${x * 14}px, ${y * 10}px)`;
    };
    const leave = () => { inner.style.transform = ""; };
    area.addEventListener("pointermove", move, { passive: true });
    area.addEventListener("pointerleave", leave);
    return () => { area.removeEventListener("pointermove", move); area.removeEventListener("pointerleave", leave); };
  }, []);
  return <div ref={ref} data-tilt className={className}>{children}</div>;
}
