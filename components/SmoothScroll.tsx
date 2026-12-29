"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";

let engine: Lenis | undefined;

// Share one scroll controller between the wheel, anchors and process navigation.
export function scrollToPosition(y: number) {
  if (engine) engine.scrollTo(y, { duration: 0.65 });
  else window.scrollTo({ top: y, behavior: "auto" });
}

export default function SmoothScroll() {
  const pathname = usePathname();
  const previous = useRef(pathname);
  const motion = useRef<Animation | null>(null);

  useLayoutEffect(() => {
    if (pathname === previous.current) return;
    previous.current = pathname;
    motion.current?.cancel();
    const main = document.getElementById("main");
    if (!main || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    motion.current = main.animate(
      [{ opacity: 0.15 }, { opacity: 1 }],
      { duration: 350, easing: "cubic-bezier(.22,1,.36,1)" },
    );
  }, [pathname]);

  useEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      engine?.destroy();
      engine = undefined;
      if (reduce.matches) {
        motion.current?.cancel();
        return;
      }
      engine = new Lenis({
        duration: 0.85,
        easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
        touchMultiplier: 1.6,
        autoRaf: true,
      });
    };
    sync();
    reduce.addEventListener("change", sync);

    // Let Next handle URL, focus, history and scroll restoration. The outgoing
    // animation self-recovers on slow or cancelled navigations.
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey ||
          e.shiftKey || e.altKey || !(e.target instanceof Element)) return;
      const a = e.target.closest<HTMLAnchorElement>("a[href]");
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      if (a.getAttribute("href")?.startsWith("#") && a.hash && engine) {
        const el = document.getElementById(a.hash.slice(1));
        if (!el) return;
        e.preventDefault();
        if (el.id === "main") {
          el.focus({ preventScroll: true });
          scrollToPosition(0);
        } else {
          engine.scrollTo(el, { offset: -104 });
        }
        return;
      }
      if (reduce.matches || a.origin !== location.origin || a.pathname === location.pathname ||
          a.pathname.startsWith("/admin")) return;
      const main = document.getElementById("main");
      if (!main) return;
      motion.current?.cancel();
      motion.current = main.animate(
        [{ opacity: 1 }, { opacity: 0.22, offset: 0.5 }, { opacity: 1 }],
        { duration: 300, easing: "ease-in-out" },
      );
    };
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      reduce.removeEventListener("change", sync);
      motion.current?.cancel();
      engine?.destroy();
      engine = undefined;
    };
  }, []);
  return null;
}
