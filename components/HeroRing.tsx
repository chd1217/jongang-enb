"use client";

import { useEffect, useRef, useState } from "react";
import { processSteps } from "@/lib/site";

const count = processSteps.length;
const R = 128;
const cx = 180;
const cy = 180;

export default function HeroRing() {
  const root = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [step, setStep] = useState(0);
  const [hovered, setHovered] = useState<number | null>(null);
  const active = hovered ?? step;
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    const update = () => setPlaying(visible && !document.hidden && !reduced.matches);
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    });
    observer.observe(el);
    document.addEventListener("visibilitychange", update);
    reduced.addEventListener("change", update);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
      reduced.removeEventListener("change", update);
    };
  }, []);

  return (
    <div ref={root} data-running={playing && hovered === null}
      className="process-orbit relative aspect-square w-full max-w-[420px]">
      <svg viewBox="-18 -18 396 396" className="h-full w-full" role="img"
        aria-label={`올바로시스템 연동 100%. ${processSteps.map(s => s.title).join(", ")}`}>
        <circle cx={cx} cy={cy} r={168} fill="none" stroke="#1f7fd6"
          strokeWidth="1.5" strokeDasharray="2 8" className="orbit-shell" />
        <circle cx={cx} cy={cy} r={152} fill="none" stroke="#333" />
        <circle cx={cx} cy={cy} r={R} fill="none" stroke="#5e5e5e" strokeDasharray="4 6" />
        <circle cx={cx} cy={cy} r={72} fill="none" stroke="#333" />

        {/* One arc per leg keeps the final handoff clockwise. CSS owns the clock. */}
        <g transform={`rotate(${active * 360 / count} 180 180)`} pointerEvents="none">
          <circle cx={cx} cy={cy} r={R} fill="none" stroke="#6cc44f"
            strokeWidth="2" strokeDasharray={`${2 * Math.PI * R / count - 14} ${2 * Math.PI * R}`}
            transform="rotate(-90 180 180)" strokeDashoffset={-7} />
          {hovered === null && (
            <g key={step} className="orbit-spark"
              style={{ "--step-angle": `${360 / count}deg` } as React.CSSProperties}
              onAnimationEnd={() => {
                setStep(n => (n + 1) % count);
              }}>
              <circle cx={cx} cy={cy - R} r="10" fill="#8fec65" opacity=".14" />
              <circle cx={cx} cy={cy - R} r="5.5" fill="#b3ff93" opacity=".38" />
              <circle cx={cx} cy={cy - R} r="2.7" fill="#eeffe4" />
            </g>
          )}
        </g>
        {processSteps.map((n, i) => {
          const a = i / count * Math.PI * 2 - Math.PI / 2;
          const x = cx + Math.cos(a) * R;
          const y = cy + Math.sin(a) * R;
          const on = i === active;
          return (
            <g key={n.no}
              onPointerEnter={(event) => { if (event.pointerType === "mouse") setHovered(i); }}
              onPointerLeave={() => setHovered(null)}>
              <circle cx={x} cy={y} r="18" fill="transparent" />
              {on && <circle className="orbit-pulse" cx={x} cy={y} r="9" fill="none"
                stroke="#9bea79" strokeWidth="1.5" pointerEvents="none" />}
              <line
                pointerEvents="none"
                x1={cx}
                y1={cy}
                x2={x}
                y2={y}
                stroke={on ? "#6cc44f" : "#2b2b2b"}
                strokeWidth="1"
                style={{ transition: "stroke 500ms ease" }}
              />
              <rect
                x={x - 7}
                y={y - 7}
                width="14"
                height="14"
                fill={on ? "#6cc44f" : "#000"}
                stroke={on ? "#6cc44f" : "#5e5e5e"}
                strokeWidth="1.5"
                style={{ transition: "all 500ms ease" }}
              />
              <text
                x={x + (Math.cos(a) > 0.1 ? 13 : Math.cos(a) < -0.1 ? -13 : 0)}
                y={y + (Math.abs(Math.cos(a)) < 0.1 ? (Math.sin(a) > 0 ? 28 : -18) : 4)}
                textAnchor={Math.cos(a) > 0.1 ? "start" : Math.cos(a) < -0.1 ? "end" : "middle"}
                fill={on ? "#ffffff" : "#898989"}
                style={{ transition: "fill 500ms ease" }}
                fontSize="11.5"
                fontWeight="700"
                letterSpacing="0.02em"
              >
                {n.title}
              </text>
            </g>
          );
        })}

        {/* 중앙 */}
        <text
          x={cx}
          y={cy - 6}
          textAnchor="middle"
          fill="#ffffff"
          fontSize="34"
          fontWeight="800"
          letterSpacing="-0.04em"
        >
          100%
        </text>
        <text
          x={cx}
          y={cy + 18}
          textAnchor="middle"
          fill="#898989"
          fontSize="11"
          fontWeight="700"
          letterSpacing="0.14em"
        >
          ALLBARO SYNC
        </text>
      </svg>
    </div>
  );
}
