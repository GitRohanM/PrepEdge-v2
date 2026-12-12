'use client';

import { useEffect, useRef, useState } from "react";
import { Navbar } from "@/components/landing/Navbar";
import { Hero } from "@/components/landing/Hero";
import { Brands } from "@/components/landing/Brands";
import { Features } from "@/components/landing/Features";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { InteractiveDemo } from "@/components/landing/InteractiveDemo";
import { DashboardPreview } from "@/components/landing/DashboardPreview";
import { Benefits } from "@/components/landing/Benefits";
import { Testimonials } from "@/components/landing/Testimonials";
import { FAQ } from "@/components/landing/FAQ";
import { CTA } from "@/components/landing/CTA";
import { Footer } from "@/components/landing/Footer";
import { UnifiedBackground } from "@/components/ui/unified-background";

export default function HomePage() {
  const [mounted, setMounted] = useState(false);
  const [isDark, setIsDark] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    // Initial theme sync
    setIsDark(document.documentElement.classList.contains("dark"));
    setMounted(true);

    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains("dark"));
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    return () => observer.disconnect();
  }, []);

  // Spotlight cursor tracking — updates CSS vars so the radial gradient follows the cursor
  useEffect(() => {
    const handleMouseMove = (e) => {
      if (containerRef.current) {
        containerRef.current.style.setProperty("--spotlight-x", `${e.clientX}px`);
        containerRef.current.style.setProperty("--spotlight-y", `${e.clientY}px`);
      }
    };
    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, []);

  const content = (
    <>
      <Navbar />
      <Hero ctaHref="/signup" />
      <Brands />
      <Features />
      <HowItWorks />
      <InteractiveDemo />
      <DashboardPreview />
      <Benefits />
      <Testimonials />
      <FAQ />
      <CTA />
      <Footer />
    </>
  );

  if (!mounted) {
    return <div className="w-full min-h-screen bg-transparent" />;
  }

  return (
    <UnifiedBackground
      ref={containerRef}
      isDark={isDark}
      className="pt-20 relative overflow-hidden spotlight-container transition-opacity duration-300 opacity-100"
    >
      {content}
    </UnifiedBackground>
  );
}
