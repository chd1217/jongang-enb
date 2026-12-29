"use client";

import { useEffect, useRef } from "react";

const LIGHT = "var(--color-cursor-light)"; // 밝은 배경 → 브랜드 그린
const DARK = "var(--color-cursor-dark)"; // 어두운 배경 → 심볼 블루

/** 커서 아래에서 처음 만나는 불투명 배경색을 찾는다. */
function backdropOf(el: Element | null): [number, number, number] {
  let node: Element | null = el;
  while (node && node !== document.documentElement) {
    const bg = getComputedStyle(node).backgroundColor;
    const m = bg.match(/rgba?\(([^)]+)\)/);
    if (m) {
      const parts = m[1].split(",").map((v) => parseFloat(v));
      const alpha = parts.length > 3 ? parts[3] : 1;
      if (alpha > 0.5) return [parts[0], parts[1], parts[2]];
    }
    node = node.parentElement;
  }
  return [255, 255, 255];
}

/** WCAG 상대 휘도. 임계값 아래면 '어두운 배경'으로 본다. */
function isDark([r, g, b]: [number, number, number]) {
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  // 0.45 기준이면 블랙 챕터(0)뿐 아니라 그린 CTA(0.26) 위에서도 블루로 전환돼
  // 커서가 배경에 묻히지 않는다.
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b) < 0.45;
}

export default function Cursor() {
  const dot = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fine = matchMedia("(hover: hover) and (pointer: fine) and (min-width: 768px) and (prefers-reduced-motion: no-preference)");
    const root = document.documentElement;
    const point = dot.current;
    const outline = ring.current;
    if (!point || !outline) return;
    const target = { x: 0, y: 0 };
    const pos = { ...target };
    let scale = 1;
    let scaleTarget = 1;
    let raf = 0;
    let visible = false;
    let dirty = false;
    let dark: boolean | undefined;
    const hide = () => {
      root.classList.remove("hide-cursor");
      cancelAnimationFrame(raf);
      raf = 0;
      visible = false;
    };
    const draw = () => {
      raf = 0;
      if (dirty) {
        dirty = false;
        const el = document.elementFromPoint(target.x, target.y);
        if (!el || el.closest("input,textarea,select,[contenteditable]:not([contenteditable=false])")) {
          hide();
          return;
        }
        scaleTarget = el.closest("a,button,[role=button],[data-cursor]") ? 1.8 : 1;
        const next = isDark(backdropOf(el));
        if (next !== dark) {
          dark = next;
          const color = dark ? DARK : LIGHT;
          point.style.setProperty("--c", color);
          outline.style.setProperty("--c", color);
        }
      }
      pos.x += (target.x - pos.x) * 0.29;
      pos.y += (target.y - pos.y) * 0.29;
      scale += (scaleTarget - scale) * 0.24;
      const settled = Math.abs(pos.x - target.x) + Math.abs(pos.y - target.y) < 0.15 &&
        Math.abs(scaleTarget - scale) < 0.005;
      if (settled) {
        Object.assign(pos, target);
        scale = scaleTarget;
      }
      point.style.transform = `translate3d(${target.x - 3}px,${target.y - 3}px,0)`;
      outline.style.transform = `translate3d(${pos.x - 14}px,${pos.y - 14}px,0) scale(${scale})`;
      outline.style.borderRadius = scaleTarget > 1 ? "24%" : "0";
      if (!visible) {
        root.classList.add("hide-cursor");
        visible = true;
      }
      if (!settled) raf = requestAnimationFrame(draw);
    };
    const refresh = () => {
      dirty = true;
      if (!raf) raf = requestAnimationFrame(draw);
    };
    const onMove = (e: PointerEvent) => {
      if (!fine.matches || e.pointerType !== "mouse") {
        if (visible || raf) hide();
        return;
      }
      target.x = e.clientX;
      target.y = e.clientY;
      if (!visible) Object.assign(pos, target);
      refresh();
    };
    const onScroll = () => { if (visible) refresh(); };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("blur", hide);
    document.addEventListener("pointerleave", hide);
    fine.addEventListener("change", hide);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("blur", hide);
      document.removeEventListener("pointerleave", hide);
      fine.removeEventListener("change", hide);
      hide();
    };
  }, []);

  return (
    <>
      <div ref={dot} className="cursor-dot hidden h-1.5 w-1.5 md:block" aria-hidden />
      <div ref={ring} className="cursor-dot cursor-ring hidden h-7 w-7 md:block" aria-hidden />
    </>
  );
}
