"use client";

import Link from "next/link";
import Image from "next/image";
import {
  ContainerAnimated,
  ContainerStagger,
  GalleryGrid,
  GalleryGridCell,
} from "@/components/ui/cta-section-with-gallery";
import { Button } from "@/components/ui/button";
import { ShinyButton } from "@/components/ui/shiny-button";


const IMAGES = [
  // Tech coding workspace
  "https://images.unsplash.com/photo-1517694712202-14dd9538aa97?q=80&w=800&auto=format&fit=crop",
  // Tech office collaboration
  "https://images.unsplash.com/photo-1522071820081-009f0129c71c?q=80&w=800&auto=format&fit=crop",
  // Confident candidate
  "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?q=80&w=800&auto=format&fit=crop",
  // Wireframes/Strategy session
  "https://images.unsplash.com/photo-1531403009284-440f080d1e12?q=80&w=800&auto=format&fit=crop",
];

export function CTA() {
  return (
    <section className="relative px-6 py-16 sm:py-20 bg-transparent">
      <div className="glass-mesh-card mx-auto max-w-6xl p-4 sm:p-6 md:p-10 lg:p-16 shadow-elevated">
        <div className="grid grid-cols-1 items-center gap-12 md:grid-cols-2">
          
          <ContainerStagger>
            <ContainerAnimated className="mb-4 block text-xs font-bold uppercase tracking-wider text-brand animate-badge-float md:text-sm">
              Ready to stand out?
            </ContainerAnimated>
            <ContainerAnimated className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-semibold tracking-tight text-slate-900 dark:text-white leading-tight">
              Land your <span className="text-gradient">dream tech offer</span>.
            </ContainerAnimated>
            <ContainerAnimated className="my-4 sm:my-6 text-sm sm:text-base md:text-lg text-muted-foreground leading-relaxed">
              Transform your interview prep with PrepEdge. Experience realistic AI-driven mock interviews, receive instant actionable feedback, and practice with resume analyses customized for top tier tech firms.
            </ContainerAnimated>
              <ShinyButton href="/signup" className="group">
                Start Preparing Free
              </ShinyButton>
          </ContainerStagger>

          <GalleryGrid>
            {IMAGES.map((imageUrl, index) => (
              <GalleryGridCell index={index} key={index} className="relative overflow-hidden rounded-2xl xs:rounded-3xl sm:rounded-[32px] shadow-lg border border-white/20 dark:border-white/5">
                <Image
                  fill
                  src={imageUrl}
                  alt={`PrepEdge preview image ${index + 1}`}
                  className="object-cover object-center transform hover:scale-105 transition-transform duration-500"
                />
              </GalleryGridCell>
            ))}
          </GalleryGrid>

        </div>
      </div>
    </section>
  );
}
