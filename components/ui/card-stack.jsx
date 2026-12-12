"use client";

import * as React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { SquareArrowOutUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

function wrapIndex(n, len) {
  if (len <= 0) return 0;
  return ((n % len) + len) % len;
}

function signedOffset(i, active, len, loop) {
  const raw = i - active;
  if (!loop || len <= 1) return raw;
  const alt = raw > 0 ? raw - len : raw + len;
  return Math.abs(alt) < Math.abs(raw) ? alt : raw;
}

export function CardStack({
  items,
  initialIndex = 0,
  maxVisible = 7,
  cardWidth = 520,
  cardHeight = 320,
  overlap = 0.48,
  spreadDeg = 48,
  perspectivePx = 1100,
  depthPx = 140,
  tiltXDeg = 12,
  activeLiftPx = 22,
  activeScale = 1.03,
  inactiveScale = 0.94,
  springStiffness = 220,
  springDamping = 24,
  loop = true,
  autoAdvance = false,
  intervalMs = 2800,
  pauseOnHover = true,
  showDots = true,
  className,
  onChangeIndex,
  renderCard,
}) {
  const reduceMotion = useReducedMotion();
  const len = items?.length ?? 0;

  const [active, setActive] = React.useState(() => wrapIndex(initialIndex, len));
  const [hovering, setHovering] = React.useState(false);

  const [dimensions, setDimensions] = React.useState({ width: cardWidth, height: cardHeight });
  const [isMobile, setIsMobile] = React.useState(false);

  React.useEffect(() => {
    setActive((a) => wrapIndex(a, len));
  }, [len]);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const handleResize = () => {
      const vw = window.innerWidth;
      const mobile = vw < 640;
      setIsMobile(mobile);
      if (mobile) {
        const padding = 76; // leave more side margin to fit offsets without horizontal page scroll
        const w = Math.min(cardWidth, vw - padding);
        const ratio = w / cardWidth;
        setDimensions({
          width: w,
          height: Math.floor(cardHeight * ratio),
        });
      } else {
        setDimensions({ width: cardWidth, height: cardHeight });
      }
    };

    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [cardWidth, cardHeight]);

  React.useEffect(() => {
    if (!len) return;
    onChangeIndex?.(active, items[active]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  const maxOffset = Math.max(0, Math.floor(maxVisible / 2));
  const responsiveOverlap = isMobile ? 0.88 : overlap; // tight card stacking on mobile
  const cardSpacing = Math.max(10, Math.round(dimensions.width * (1 - responsiveOverlap)));
  const stepDeg = maxOffset > 0 ? (isMobile ? spreadDeg * 0.4 : spreadDeg) / maxOffset : 0; // reduce spread angle slightly on mobile to avoid overflow

  const canGoPrev = loop || active > 0;
  const canGoNext = loop || active < len - 1;

  const prev = React.useCallback(() => {
    if (!len || !canGoPrev) return;
    setActive((a) => wrapIndex(a - 1, len));
  }, [canGoPrev, len]);

  const next = React.useCallback(() => {
    if (!len || !canGoNext) return;
    setActive((a) => wrapIndex(a + 1, len));
  }, [canGoNext, len]);

  const onKeyDown = (e) => {
    if (e.key === "ArrowLeft") prev();
    if (e.key === "ArrowRight") next();
  };

  React.useEffect(() => {
    if (!autoAdvance || reduceMotion || !len) return;
    if (pauseOnHover && hovering) return;
    const id = window.setInterval(() => {
      if (loop || active < len - 1) next();
    }, Math.max(700, intervalMs));
    return () => window.clearInterval(id);
  }, [autoAdvance, intervalMs, hovering, pauseOnHover, reduceMotion, len, loop, active, next]);

  if (!len) return null;

  const activeItem = items[active];

  return (
    <div
      className={cn("relative w-full select-none", className)}
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
      onKeyDown={onKeyDown}
      tabIndex={0}
      role="region"
      aria-roledescription="carousel"
    >
      <div
        className="relative mx-auto flex items-center justify-center"
        style={{ height: dimensions.height + (isMobile ? 80 : 120), perspective: `${perspectivePx}px` }}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10"
          style={{
            background:
              "radial-gradient(ellipse 60% 50% at 50% 55%, hsl(var(--primary) / 0.12), transparent 70%)",
          }}
        />

        <div
          className="relative"
          style={{ width: dimensions.width, height: dimensions.height, transformStyle: "preserve-3d" }}
        >
          {items.map((item, i) => {
            const off = signedOffset(i, active, len, loop);
            const abs = Math.abs(off);
            if (abs > maxOffset) return null;

            const rotateZ = off * stepDeg;
            const x = off * cardSpacing;
            const y = abs * 10;
            const z = -abs * depthPx;
            const isActive = off === 0;
            const scale = isActive ? activeScale : inactiveScale;
            const lift = isActive ? -activeLiftPx : 0;
            const rotateX = isActive ? 0 : tiltXDeg;
            const zIndex = 100 - abs;

            const dragProps = isActive
              ? {
                  drag: "x",
                  dragConstraints: { left: 0, right: 0 },
                  dragElastic: 0.35,
                  onDragEnd: (_e, info) => {
                    if (reduceMotion) return;
                    const travel = info.offset.x;
                    const v = info.velocity.x;
                    const threshold = Math.min(160, dimensions.width * 0.12);
                    if (travel > threshold || v > 650) prev();
                    else if (travel < -threshold || v < -650) next();
                  },
                }
              : {};

            return (
              <motion.div
                key={item.id}
                className="absolute left-0 top-0 cursor-grab active:cursor-grabbing"
                style={{ width: dimensions.width, height: dimensions.height, zIndex }}
                initial={false}
                animate={{
                  x,
                  y: y + lift,
                  z,
                  rotateZ,
                  rotateX,
                  scale,
                  opacity: 1,
                }}
                transition={{
                  type: "spring",
                  stiffness: springStiffness,
                  damping: springDamping,
                }}
                onClick={() => setActive(i)}
                {...dragProps}
              >
                <div className="h-full w-full">
                  {renderCard ? renderCard(item, { active: isActive }) : <DefaultFanCard item={item} />}
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>

      {showDots ? (
        <div className="mt-2 flex flex-col items-center gap-3">
          <div className="flex items-center gap-2">
            {items.map((it, idx) => {
              const on = idx === active;
              return (
                <button
                  key={it.id}
                  type="button"
                  onClick={() => setActive(idx)}
                  className={cn(
                    "h-2 w-2 rounded-full transition",
                    on ? "bg-foreground" : "bg-foreground/30 hover:bg-foreground/50",
                  )}
                  aria-label={`Go to ${it.title}`}
                />
              );
            })}
          </div>
          {activeItem?.href ? (
            <a
              href={activeItem.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition hover:text-foreground"
            >
              {activeItem.ctaLabel ?? "Learn more"}
              <SquareArrowOutUpRight className="h-3.5 w-3.5" />
            </a>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function DefaultFanCard({ item }) {
  return (
    <div className="relative h-full w-full overflow-hidden glass-mesh-card shadow-elevated">
      <div className="absolute inset-0">
        {item.imageSrc ? (
          <img src={item.imageSrc} alt={item.title} className="h-full w-full object-cover" draggable={false} />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-muted text-muted-foreground">No image</div>
        )}
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/80 via-black/40 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 p-5 text-white">
        <h3 className="text-xl font-semibold tracking-tight">{item.title}</h3>
        {item.description ? <p className="mt-1 text-sm text-white/80">{item.description}</p> : null}
      </div>
    </div>
  );
}

