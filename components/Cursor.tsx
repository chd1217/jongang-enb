"use client";

import { useEffect, useRef } from "react";

/** 커서 아래에서 처음 만나는 불투명 배경색을 찾는다. */
function backdropOf(el: Element | null): [number, number, number] {
  let node: Element | null = el;
  while (node && node !== document.documentElement) {
    // The black hero uses a gradient over a transparent background.
    if (node.classList.contains("dark-ch")) return [0, 0, 0];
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

const MEDIA = "(hover: hover) and (pointer: fine) and (min-width: 768px) and (prefers-reduced-motion: no-preference)";
const NATIVE = "input, textarea, select, [contenteditable]:not([contenteditable=false])";
const ACTION = "a, button, [role=button], [data-cursor]";

export default function Cursor() {
  const dot = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    const point = dot.current;
    const outline = ring.current;
    const ctx = outline?.getContext("2d");
    if (!point || !outline || !ctx || !ctx.roundRect) return;
    const fine = matchMedia(MEDIA);
    const palette = getComputedStyle(root);
    const light = palette.getPropertyValue("--color-cursor-light").trim() || "#40a030";
    const dark = palette.getPropertyValue("--color-cursor-dark").trim() || "#2e8ee0";

    let x = 0, y = 0, px = 0, py = 0;
    let target = 0, progress = 0;
    let ratio = 0, center = 0;
    let lastHalf = 0, lastRadius = 0, lastCore = 0;
    let color = light, lastColor = "";
    let visible = false, dirty = false, raf = 0, last = 0;

    const hide = () => {
      root.classList.remove("hide-cursor");
      cancelAnimationFrame(raf);
      visible = false;
      raf = last = progress = 0;
    };

    const draw = (now: number) => {
      raf = 0;
      if (dirty) {
        dirty = false;
        const el = document.elementFromPoint(x, y);
        if (!el || el.closest(NATIVE)) {
          hide();
          return;
        }
        target = el.closest(ACTION) ? 1 : 0;
        color = isDark(backdropOf(el)) ? dark : light;
      }

      // Match the preview's 60 Hz easing at any display refresh rate.
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      const follow = 1 - Math.pow(0.71, dt * 60);
      px += (x - px) * follow;
      py += (y - py) * follow;
      progress += (target - progress) * (1 - Math.pow(0.76, dt * 60));
      const moving = Math.abs(x - px) + Math.abs(y - py) > 0.05 ||
        Math.abs(target - progress) > 0.001;
      if (!moving) {
        px = x;
        py = y;
        progress = target;
      }
      last = moving ? now : 0;

      // Keep a small native-resolution surface. Repaint only when its shape or color changes.
      const d = window.devicePixelRatio || 1;
      if (d !== ratio) {
        ratio = d;
        center = Math.round(25 * d) + 1;
        outline.width = outline.height = 2 * center;
        outline.style.width = outline.style.height = `${2 * center / d}px`;
        lastHalf = lastCore = 0;
      }
      const half = Math.round((14 + 11 * progress) * d);
      const radius = Math.round(half * 0.48 * progress);
      const core = Math.max(1, Math.round((3 - progress) * d));
      if (half !== lastHalf || radius !== lastRadius || color !== lastColor) {
        const weight = Math.max(1, Math.round(d));
        const edge = center - half + weight / 2;
        const side = 2 * half - weight;
        ctx.clearRect(0, 0, outline.width, outline.height);
        ctx.beginPath();
        ctx.lineWidth = weight;
        ctx.strokeStyle = color;
        ctx.roundRect(edge, edge, side, side, Math.max(0, radius - weight / 2));
        ctx.stroke();
        lastHalf = half;
        lastRadius = radius;
      }
      if (core !== lastCore) {
        point.style.width = point.style.height = `${2 * core / d}px`;
        lastCore = core;
      }
      if (color !== lastColor) {
        point.style.backgroundColor = color;
        lastColor = color;
      }
      const position = (v: number, offset: number) => (Math.round(v * d) - offset) / d;
      point.style.transform = `translate3d(${position(x, core)}px,${position(y, core)}px,0)`;
      outline.style.transform = `translate3d(${position(px, center)}px,${position(py, center)}px,0)`;
      if (!visible) {
        root.classList.add("hide-cursor");
        visible = true;
      }
      if (moving) raf = requestAnimationFrame(draw);
    };

    const refresh = () => {
      dirty = true;
      if (!raf) raf = requestAnimationFrame(draw);
    };
    const move = (event: PointerEvent) => {
      if (!fine.matches || event.pointerType !== "mouse" || document.hidden) {
        if (visible || raf) hide();
        return;
      }
      x = event.clientX;
      y = event.clientY;
      if (!visible) {
        px = x;
        py = y;
      }
      refresh();
    };
    const layoutChanged = () => { if (visible) refresh(); };

    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerover", move, { passive: true });
    window.addEventListener("pointerdown", move, { passive: true });
    window.addEventListener("pointercancel", hide);
    window.addEventListener("scroll", layoutChanged, true);
    window.addEventListener("resize", layoutChanged);
    window.addEventListener("blur", hide);
    document.addEventListener("pointerleave", hide);
    document.addEventListener("visibilitychange", hide);
    fine.addEventListener("change", hide);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerover", move);
      window.removeEventListener("pointerdown", move);
      window.removeEventListener("pointercancel", hide);
      window.removeEventListener("scroll", layoutChanged, true);
      window.removeEventListener("resize", layoutChanged);
      window.removeEventListener("blur", hide);
      document.removeEventListener("pointerleave", hide);
      document.removeEventListener("visibilitychange", hide);
      fine.removeEventListener("change", hide);
      hide();
    };
  }, []);

  return (
    <>
      <div ref={dot} className="cursor-layer" aria-hidden />
      <canvas ref={ring} className="cursor-layer" aria-hidden />
    </>
  );
}
