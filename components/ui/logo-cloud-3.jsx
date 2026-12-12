"use client";

import { InfiniteSlider } from "@/components/ui/infinite-slider";
import { cn } from "@/lib/utils";

export function LogoCloud({ className, logos, ...props }) {
  return (
    <div className={cn("relative w-full", className)} {...props}>
      <InfiniteSlider gap={56} duration={30} durationOnHover={120}>
        {logos.map((logo) => (
          <div
            key={logo.alt}
            className="flex items-center gap-2.5 opacity-80 hover:opacity-100 transition-all duration-200 shrink-0"
          >
            {logo.iconSrc && (
              <img
                src={logo.iconSrc}
                alt={`${logo.alt} icon`}
                className="h-4 sm:h-5 md:h-6 w-auto object-contain rounded-lg"
                loading="lazy"
              />
            )}
            {/* Light mode logo / default */}
            <img
              src={logo.src}
              alt={logo.alt}
              className={cn(
                "h-4 sm:h-5 md:h-6 w-auto object-contain",
                logo.darkSrc && "dark:hidden",
                logo.invertDark && "dark:invert"
              )}
              loading="lazy"
            />
            {/* Dark mode logo if present */}
            {logo.darkSrc && (
              <img
                src={logo.darkSrc}
                alt={`${logo.alt} dark`}
                className="hidden h-4 sm:h-5 md:h-6 w-auto object-contain dark:block"
                loading="lazy"
              />
            )}
          </div>
        ))}
      </InfiniteSlider>
      <div className="pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-background to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-24 bg-gradient-to-l from-background to-transparent" />
    </div>
  );
}

