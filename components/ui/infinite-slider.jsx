"use client";

import { useRef } from "react";
import { cn } from "@/lib/utils";

export function InfiniteSlider({
  children,
  gap = 16,
  duration = 25,
  durationOnHover,
  direction = "horizontal",
  reverse = false,
  className,
}) {
  const sliderRef = useRef(null);

  // Only horizontal mode is supported (matching current landing usage).
  if (direction !== "horizontal") {
    return <div className={cn("overflow-hidden", className)}>{children}</div>;
  }

  const keyframesName = reverse ? "marqueeReverse" : "marquee";

  const handleMouseEnter = () => {
    if (sliderRef.current && durationOnHover) {
      const playbackRate = duration / durationOnHover;
      const animations = sliderRef.current.getAnimations();
      animations.forEach((anim) => {
        if (typeof anim.updatePlaybackRate === "function") {
          anim.updatePlaybackRate(playbackRate);
        } else {
          anim.playbackRate = playbackRate;
        }
      });
    }
  };

  const handleMouseLeave = () => {
    if (sliderRef.current && durationOnHover) {
      const animations = sliderRef.current.getAnimations();
      animations.forEach((anim) => {
        if (typeof anim.updatePlaybackRate === "function") {
          anim.updatePlaybackRate(1);
        } else {
          anim.playbackRate = 1;
        }
      });
    }
  };

  return (
    <div
      className={cn("overflow-hidden", className)}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <div
        ref={sliderRef}
        className="flex w-max"
        style={{
          gap,
          animation: `${keyframesName} ${duration}s linear infinite`,
        }}
      >
        {children}
        {children}
      </div>
    </div>
  );
}


