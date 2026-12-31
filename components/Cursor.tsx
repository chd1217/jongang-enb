"use client";

import { useEffect, useRef } from "react";
import { createOutlineRenderer } from "./cursorOutline";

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
const ENTER_MS = 340;
const LEAVE_MS = 210;
const GAP_MS = 50;

export default function Cursor() {
  const dot = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    const point = dot.current;
    const outline = ring.current;
    const ctx = outline?.getContext("2d");
    if (!point || !ctx) return;
    const renderOutline = createOutlineRenderer(ctx);
    const fine = matchMedia(MEDIA);
    const palette = getComputedStyle(root);
    const light = palette.getPropertyValue("--color-cursor-light").trim() || "#40a030";
    const dark = palette.getPropertyValue("--color-cursor-dark").trim() || "#2e8ee0";

    let x = 0, y = 0, px = 0, py = 0;
    let target = 0, phase = 0, direction = 1, hold = 0;
    let lastCore = 0;
    let color = light, lastColor = "";
    let visible = false, dirty = false, raf = 0, last = 0;

    const hide = () => {
      root.classList.remove("hide-cursor");
      cancelAnimationFrame(raf);
      visible = false;
      raf = last = phase = hold = 0;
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

      const dt = last ? Math.min(50, now - last) : 1000 / 60;
      // A click or a brief gap between links must not start another turn.
      if (target) {
        if (phase === 0) direction = x - px < -0.5 ? -1 : 1;
        hold = GAP_MS;
        phase = Math.min(1, phase + dt / ENTER_MS);
      } else {
        phase = Math.max(0, phase - Math.max(0, dt - hold) / LEAVE_MS);
        hold = Math.max(0, hold - dt);
      }

      const follow = 1 - Math.pow(0.71, dt * 0.06);
      px += (x - px) * follow;
      py += (y - py) * follow;
      if (Math.abs(x - px) + Math.abs(y - py) < 0.05) {
        px = x;
        py = y;
      }
      const moving = px !== x || py !== y || phase !== target;
      last = moving ? now : 0;

      // The quarter turn eases out slightly ahead of the size transition.
      const progress = phase * phase * (3 - 2 * phase);
      const angle = direction * (Math.PI / 2) * phase * phase * (6 - 8 * phase + 3 * phase * phase);
      const d = window.devicePixelRatio || 1;
      renderOutline(px, py, d, progress, angle, color);
      const core = Math.max(1, Math.round((6 - 2 * progress) * d));
      if (core / d !== lastCore) {
        lastCore = core / d;
        point.style.width = point.style.height = `${lastCore}px`;
      }
      if (color !== lastColor) {
        point.style.backgroundColor = color;
        lastColor = color;
      }
      const position = (v: number) => Math.round(v * d - core / 2) / d;
      point.style.transform = `translate3d(${position(x)}px,${position(y)}px,0)`;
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
