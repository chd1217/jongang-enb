"use client";

import { useEffect, useRef } from "react";
import { processSteps } from "@/lib/site";
import { drawOrbit } from "./heroOrbit";

const titles = processSteps.map(step => step.title);
const cycleMs = titles.length * 1600;

export default function HeroRing() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const ctx = el.getContext("2d");
    if (!ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let inView = false;
    let last: number | null = null;
    let frame = 0;
    let ms = 750;
    let shell = 750;
    let hovered = -1;

    let density = 2;
    const draw = () => {
      drawOrbit(ctx, el.width / density, el.height / density, density, ms, 1, titles, shell);
    };
    const measure = () => {
      const { width, height } = el.getBoundingClientRect();
      if (!width || !height) return;
      density = Math.min(3, Math.max(2, window.devicePixelRatio || 1));
      const w = Math.round(width * density), h = Math.round(height * density);
      if (el.width !== w || el.height !== h) {
        el.width = w;
        el.height = h;
      }
      draw();
      if (!el.dataset.ready) el.dataset.ready = "true";
    };

    const tick = (now: number) => {
      if (last !== null) {
        const elapsed = now - last;
        ms = (ms + elapsed) % cycleMs;
        shell = (shell + elapsed) % 40000;
      }
      last = now;
      draw();
      frame = requestAnimationFrame(tick);
    };

    const update = () => {
      cancelAnimationFrame(frame);
      last = null;
      if (reduced.matches && hovered === -1) ms = 750;
      if (!inView || document.hidden) return;
      draw();
      if (!reduced.matches && hovered === -1) frame = requestAnimationFrame(tick);
    };

    const select = (index: number) => {
      if (index === hovered) return;
      hovered = index;
      if (index >= 0) ms = index * 1600 + 750;
      update();
    };
    const leave = () => select(-1);
    const point = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const rect = el.getBoundingClientRect();
      const scale = Math.min(rect.width / 515, rect.height / 414);
      if (!scale) return;
      const x = (event.clientX - rect.left - rect.width / 2) / scale;
      const y = (event.clientY - rect.top - rect.height / 2) / scale - 9;
      const index = titles.findIndex((_, i) => {
        const angle = 2 * Math.PI * i / titles.length - Math.PI / 2;
        const side = i === 1 || i === 4;
        const direction = Math.sign(Math.cos(angle));
        const labelX = i === 0 ? 0 : direction * (side ? (rect.width < 380 ? 203 : 210) : 122);
        const labelY = i === 0 ? -187 : side ? -54 : 158;
        return Math.hypot(x - 128 * Math.cos(angle), y - 128 * Math.sin(angle)) < 18 ||
          (Math.abs(x - labelX) < 38 && Math.abs(y - labelY) < 11);
      });
      select(index);
    };

    const visibility = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      update();
    });
    const resize = new ResizeObserver(measure);
    measure();
    resize.observe(el);
    visibility.observe(el);
    el.addEventListener("pointermove", point);
    el.addEventListener("pointerleave", leave);
    el.addEventListener("pointercancel", leave);
    document.addEventListener("visibilitychange", update);
    window.addEventListener("resize", measure);
    reduced.addEventListener("change", update);
    return () => {
      cancelAnimationFrame(frame);
      visibility.disconnect();
      resize.disconnect();
      el.removeEventListener("pointermove", point);
      el.removeEventListener("pointerleave", leave);
      el.removeEventListener("pointercancel", leave);
      document.removeEventListener("visibilitychange", update);
      window.removeEventListener("resize", measure);
      reduced.removeEventListener("change", update);
    };
  }, []);

  return (
    <div role="img" aria-label={`올바로시스템 연동 100%. ${titles.join(", ")}`}
      className="relative aspect-[6/5] w-full max-w-[515px]">
      <canvas ref={canvas} aria-hidden="true" className="peer absolute inset-0 h-full w-full" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-white peer-data-[ready=true]:hidden">
        <strong className="text-3xl">100%</strong>
        <span className="text-xs tracking-widest text-white/60">ALLBARO SYNC</span>
      </div>
    </div>
  );
}
