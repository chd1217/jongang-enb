"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { scrollToPosition } from "./SmoothScroll";
import { processSteps } from "@/lib/site";
import transportPhoto from "@/public/about/transport-detail.jpg";
import sortingPhoto from "@/public/about/waste-detail.jpg";
import shreddingPhoto from "@/public/about/facility-detail.jpg";
import inspectionPhoto from "@/public/about/process-detail.jpg";
import shippingPhoto from "@/public/about/material-detail.jpg";

const STEP_PHOTOS = [transportPhoto, sortingPhoto, shreddingPhoto, inspectionPhoto, shippingPhoto];

/** PC 스크롤 진행 및 모바일 스냅 이동에 연동되는 5단계 공정. */
export default function HorizontalProcess() {
  const wrap = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [desktopActive, setDesktopActive] = useState(0);
  const [mobile, setMobile] = useState(true);
  const [mobileActive, setMobileActive] = useState(0);
  const [hasSwiped, setHasSwiped] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1023px), (max-height: 559px), (prefers-reduced-motion: reduce)");
    const sync = () => {
      setMobile(mq.matches);
      setMobileActive(0);
      setHasSwiped(false);
    };
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (mobile) return;
    const el = wrap.current;
    const tr = track.current;
    if (!el || !tr) return;

    let raf = 0;
    let last = -1;
    let lastProgress = -1;
    const update = () => {
      raf = 0;
      const scrollable = Math.max(el.offsetHeight - window.innerHeight, 1);
      const progress = Math.max(0, Math.min(1, -el.getBoundingClientRect().top / scrollable));
      if (progress === lastProgress) return;
      lastProgress = progress;
      // Mirror the actual left gutter at the end, including on ultra-wide screens.
      const first = tr.firstElementChild as HTMLElement;
      const final = tr.lastElementChild as HTMLElement;
      const distance = Math.max(final.offsetLeft + final.offsetWidth + first.offsetLeft - tr.clientWidth, 0);
      tr.style.transform = `translate3d(${-progress * distance}px,0,0)`;
      el.style.setProperty("--process-progress", String(progress));
      const index = Math.round(progress * (processSteps.length - 1));
      if (index !== last) {
        last = index;
        setDesktopActive(index);
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    const resize = () => {
      lastProgress = -1;
      onScroll();
    };
    const size = new ResizeObserver(resize);
    size.observe(el);
    size.observe(tr);
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", resize);
      size.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [mobile]);

  const active = mobile ? mobileActive : desktopActive;
  const goTo = (index: number) => {
    const el = wrap.current;
    if (!el) return;
    const start = window.scrollY + el.getBoundingClientRect().top;
    scrollToPosition(start + (el.offsetHeight - window.innerHeight) * index / (processSteps.length - 1));
  };

  const cards = processSteps.map((s, i) => {
    const photo = STEP_PHOTOS[i];
    return (
      <article
        key={s.no}
        className={`corner card process-card ${mobile ? "process-card-snap" : "process-card-scroll"} flex h-full shrink-0 flex-col p-7 ${mobile ? "w-[82vw] sm:w-[400px]" : "w-[26vw] min-w-[320px]"}`}
        data-active={i === active}
        aria-current={i === active ? "step" : undefined}
      >
        <div className="process-card-heading flex items-start justify-between pt-3">
          <span className="process-number num text-[3.5rem] text-hairline">{s.no}</span>
          <span className="cap-xs text-mute">STEP</span>
        </div>
        <div className="process-card-photo">
          <Image
            src={photo}
            alt=""
            fill
            sizes="(min-width: 1024px) 26vw, (min-width: 640px) 344px, 82vw"
            placeholder="blur"
            className="object-cover"
          />
        </div>
        <div>
          <h3 className="process-card-title text-ink">{s.title}</h3>
          <p className="process-card-desc mt-4 text-body">{s.desc}</p>
          <div className="process-card-progress mt-7 h-[3px] w-full bg-soft">
            <div
              className="h-[3px] bg-primary"
              style={{ width: `${((i + 1) / processSteps.length) * 100}%` }}
            />
          </div>
        </div>
      </article>
    );
  });

  if (mobile) {
    return (
      <div>
      <p className={`process-swipe-hint mb-4 px-[var(--pad)] text-[12px] text-mute ${hasSwiped ? "opacity-0" : "opacity-100"}`} aria-hidden={hasSwiped}>
        옆으로 넘겨 확인하세요 <span aria-hidden>→</span>
      </p>
      <div
        className="process-snap flex snap-x snap-mandatory gap-4 overflow-x-auto px-[var(--pad)] pt-2 pb-6"
        role="region"
        data-lenis-prevent-horizontal=""
        aria-label="5단계 처리 공정. 좌우 방향키로 이동할 수 있습니다."
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
          event.preventDefault();
          const el = event.currentTarget;
          const stride = (el.firstElementChild?.getBoundingClientRect().width ?? 320) + 16;
          el.scrollBy({ left: event.key === "ArrowRight" ? stride : -stride, behavior: "auto" });
        }}
        onScroll={(event) => {
          const el = event.currentTarget;
          const stride = (el.firstElementChild?.getBoundingClientRect().width ?? 320) + 16;
          const last = el.scrollLeft >= el.scrollWidth - el.clientWidth - 2;
          setMobileActive(last ? processSteps.length - 1 : Math.max(0, Math.min(processSteps.length - 1, Math.round(el.scrollLeft / stride))));
          if (el.scrollLeft > 24) setHasSwiped(true);
        }}
      >
        {cards.map((c, i) => (
          <div key={i} className="shrink-0 snap-start">
            {c}
          </div>
        ))}
      </div>
      <p className="px-[var(--pad)] pb-6 text-right text-[12px] text-mute" aria-live="polite" aria-atomic="true">
        <span className="font-bold accent">{String(active + 1).padStart(2, "0")}</span> / {String(processSteps.length).padStart(2, "0")}
      </p>
      </div>
    );
  }

  return (
    <div ref={wrap} style={{ height: "230vh" }} className="relative">
      <div className="process-stage sticky top-0 flex h-screen flex-col justify-center overflow-hidden">
        {/* 5단계 연결 타임라인 */}
        <div className="mx-auto hidden w-full max-w-[var(--maxw)] px-[var(--pad)] lg:block">
          <div className="relative flex items-start justify-between">
            <div className="absolute top-[6px] h-[2px] bg-hairline"
              style={{ insetInline: `${50 / processSteps.length}%` }} aria-hidden>
              <div className="process-fill" />
            </div>
            {processSteps.map((s, i) => {
              const on = i <= active;
              return (
                <button
                  type="button"
                  key={s.no}
                  onClick={() => goTo(i)}
                  aria-current={i === active ? "step" : undefined}
                  className="process-stop relative flex flex-col items-center gap-3 px-2 text-center"
                  style={{ width: `${100 / processSteps.length}%` }}
                >
                  <span
                    className={`block h-3.5 w-3.5 shrink-0 border transition-colors duration-300 ${
                      on ? "border-primary bg-primary" : "border-hairline bg-white"
                    }`}
                  />
                  <span
                    className={`text-[15px] leading-snug font-bold transition-colors duration-300 ${on ? "text-ink" : "text-mute"}`}
                  >
                    {s.title}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div
          ref={track}
          className="relative flex shrink-0 gap-5 pl-[max(var(--pad),calc((100vw-var(--maxw))/2+var(--pad)))]"
          style={{ height: "clamp(324px, 52vh, 440px)" }}
        >
          {cards}
        </div>

        <div className="mx-auto flex w-full max-w-[var(--maxw)] items-center gap-5 px-[var(--pad)]">
          <span className="text-[13px] font-bold accent">01</span>
          <div className="h-[3px] flex-1 bg-soft">
            <div className="process-fill" />
          </div>
          <span className="text-[13px] font-bold text-mute">
            {String(processSteps.length).padStart(2, "0")}
          </span>
        </div>
      </div>
    </div>
  );
}
