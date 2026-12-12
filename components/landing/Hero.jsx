"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { ArrowRight, Play, TrendingUp, Check } from "lucide-react";
import { ShinyButton } from "@/components/ui/shiny-button";


function Typewriter({
  speed = 70,
  deleteSpeed = 28,
  delay = 2500,
  startDelay = 700,
}) {
  const sentences = [
    { text1: "Ace your next", text2: "interview." },
    { text1: "Land your absolute", text2: "dream job." },
    { text1: "Master your technical", text2: "screen rounds." },
    { text1: "Build standard-setting", text2: "system designs." }
  ];

  const [sentenceIndex, setSentenceIndex] = useState(0);
  const [charCount, setCharCount] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);

  const { text1, text2 } = sentences[sentenceIndex];

  useEffect(() => {
    let timer;
    const totalLen = text1.length + text2.length;

    const tick = () => {
      if (!isDeleting) {
        // Typing
        if (charCount >= totalLen) {
          timer = setTimeout(() => {
            setIsDeleting(true);
          }, delay);
        } else {
          // Check if current typing character is a space for natural pacing
          const isSpace = charCount < text1.length
            ? text1.charAt(charCount) === " "
            : text2.charAt(charCount - text1.length) === " ";

          // Natural human variance (jitter) + space boundary delay
          const organicSpeed = speed + (Math.random() - 0.5) * 15;
          const spaceDelay = isSpace ? 80 : 0;

          timer = setTimeout(() => {
            setCharCount((prev) => prev + 1);
          }, Math.max(20, organicSpeed + spaceDelay));
        }
      } else {
        // Deleting (elegant, controlled, and readable)
        if (charCount <= 0) {
          timer = setTimeout(() => {
            setIsDeleting(false);
            setSentenceIndex((prev) => (prev + 1) % sentences.length);
          }, startDelay);
        } else {
          const organicDelete = deleteSpeed + (Math.random() - 0.5) * 8;
          timer = setTimeout(() => {
            setCharCount((prev) => prev - 1);
          }, Math.max(15, organicDelete));
        }
      }
    };

    tick();
    return () => clearTimeout(timer);
  }, [charCount, isDeleting, text1, text2, speed, deleteSpeed, delay, startDelay, sentences.length]);

  const showLine2 = charCount > text1.length;
  const line1Text = text1.slice(0, charCount);
  const line2Text = showLine2 ? text2.slice(0, charCount - text1.length) : "";

  const cursor = (
    <span
      aria-hidden
      className="ml-1 inline-block h-[0.9em] w-[3px] -translate-y-[0.05em] bg-blue-600 align-middle dark:bg-blue-400 custom-smooth-cursor"
    />
  );

  return (
    <>
      <style
        dangerouslySetInnerHTML={{
          __html: `
            @keyframes cursor-blink {
              0%, 100% { opacity: 1; }
              50% { opacity: 0; }
            }
            .custom-smooth-cursor {
              animation: cursor-blink 0.8s ease-in-out infinite;
            }
          `,
        }}
      />
      <span className="block min-h-[1.15em]">
        {line1Text}
        {!showLine2 && cursor}
      </span>
      <span className="block min-h-[1.15em]">
        <span className="text-gradient">{line2Text}</span>
        {showLine2 && cursor}
      </span>
    </>
  );
}

export function Hero({
  title: _title,
  subtitle: _subtitle,
  ctaLabel = "Start practicing free",
  ctaHref = "/signup",
}) {
  useEffect(() => {
    const id = "prepedge-hero-fonts";
    if (document.getElementById(id)) return;
    const link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    link.href =
      "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Plus+Jakarta+Sans:wght@700;800&display=swap";
    document.head.appendChild(link);
  }, []);

  return (
    <section
      className="relative isolate min-h-[82vh] w-full flex items-center justify-center overflow-hidden bg-transparent selection:bg-blue-100 selection:text-blue-900 dark:bg-transparent"
      style={{ fontFamily: "'Inter', sans-serif" }}
    >

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 py-12 sm:py-16 lg:px-12">
        <div className="grid grid-cols-1 items-start gap-16 lg:grid-cols-2 lg:gap-20">
          {/* Left: copy */}
          <div className="relative z-10 flex flex-col items-start">
            <div
              className="mb-10 inline-flex items-center gap-2.5 rounded-full border border-blue-100/80 bg-white/60 px-4 py-1.5 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-white/5 animate-badge-float"
              style={{ animationDelay: "0.5s" }}
            >
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-blue-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-blue-600" />
              </span>
              <span className="text-[11px] font-bold uppercase tracking-widest text-blue-800 dark:text-blue-300">
                Now with LLaMA 3.3 Feedback
              </span>
            </div>

            <h1
              className="mb-8 text-4xl sm:text-5xl md:text-6xl font-extrabold leading-[1.15] sm:leading-[1.05] lg:leading-[0.95] tracking-tight text-slate-900 lg:text-[5.5rem] dark:text-white min-h-[6.5rem] xs:min-h-[7.5rem] sm:min-h-[10rem] md:min-h-[10.5rem] lg:min-h-[11.5rem] xl:min-h-[11rem]"
              style={{
                fontFamily: "'Plus Jakarta Sans', sans-serif",
                animation: "fade-up 0.8s ease-out both",
                animationDelay: "0.1s",
              }}
            >
              <Typewriter />
            </h1>

            <p
              className="mb-8 sm:mb-10 max-w-md text-base sm:text-lg md:text-xl leading-relaxed text-slate-500 dark:text-slate-400"
              style={{ animation: "fade-up 0.8s ease-out both", animationDelay: "0.25s" }}
            >
              PrepEdge simulates real interviews with an AI coach that gives you the exact tactical feedback you need to
              land top-tier offers.
            </p>

            <div
              className="flex flex-wrap items-center gap-5"
              style={{ animation: "fade-up 0.8s ease-out both", animationDelay: "0.4s" }}
            >
              <ShinyButton href={ctaHref} className="group h-[56px] flex items-center justify-center">
                {ctaLabel}
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </ShinyButton>
              <ShinyButton href="#demo" className="group shadow-none h-[56px] flex items-center justify-center" style={{ '--shiny-cta-bg': '#0f172a', '--shiny-cta-bg-subtle': '#1e293b' }}>
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-white dark:bg-white/10 dark:text-white">
                  <Play className="h-3.5 w-3.5 fill-current animate-pulse" />
                </span>
                Watch demo
              </ShinyButton>
            </div>

            <div
              className="mt-8 sm:mt-12 flex items-center gap-4 sm:gap-8"
              style={{ animation: "fade-up 0.8s ease-out both", animationDelay: "0.55s" }}
            >
              <div className="flex -space-x-3">
                {[
                  "https://i.pravatar.cc/80?img=33",
                  "https://i.pravatar.cc/80?img=12",
                  "https://i.pravatar.cc/80?img=47",
                  "https://i.pravatar.cc/80?img=62",
                ].map((src, i) => (
                  <div
                    key={i}
                    className="relative h-8 w-8 sm:h-10 sm:w-10 overflow-hidden rounded-full border-2 border-white ring-4 ring-white/10 dark:border-zinc-900"
                  >
                    <Image
                      src={src}
                      alt={`Candidate avatar ${i + 1}`}
                      width={40}
                      height={40}
                      className="object-cover"
                    />
                  </div>
                ))}
              </div>
              <div className="h-8 sm:h-10 w-px bg-slate-200 dark:bg-white/10" />
              <div className="flex flex-col">
                <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">12,000+ candidates</span>
                <span className="text-[10px] sm:text-[12px] font-medium text-slate-400 dark:text-slate-500">
                  Hired by top tech companies
                </span>
              </div>
            </div>
          </div>

          {/* Right: visual */}
          <div
            className="relative flex items-center justify-center"
            style={{ animation: "fade-up 1s ease-out both", animationDelay: "0.2s" }}
          >
            {/* Decorative ring */}
            <div className="absolute -z-10 h-[110%] w-[110%] rotate-3 rounded-[3rem] border border-blue-100 dark:border-white/10" />

            {/* Main image card */}
            <div className="group relative z-0 -rotate-1 glass-mesh-card p-3 shadow-2xl transition-transform duration-500 hover:rotate-0">
              <div className="overflow-hidden rounded-[28px]">
                <Image
                  src="/landing/hero-interview.png"
                  alt="PrepEdge interview performance insights"
                  width={600}
                  height={400}
                  priority
                  className="block h-auto w-full"
                />
              </div>
 
              {/* Floating card — top left */}
              <div
                className="absolute -left-10 -top-10 z-20 hidden min-w-[200px] glass-mesh-card p-6 shadow-xl md:block animate-badge-float"
              >
                <div className="mb-3 flex items-center gap-3">
                  <div className="rounded-xl bg-[#3b82f6] p-2.5 text-white">
                    <TrendingUp className="h-5 w-5" />
                  </div>
                  <span className="text-xs font-semibold tracking-tight text-slate-600 dark:text-slate-300">
                    Avg. score lift
                  </span>
                </div>
                <div
                  className="text-4xl font-extrabold text-[#3b82f6] dark:text-[#a78bfa]"
                >
                  +38%
                </div>
              </div>
 
              {/* Floating card — bottom right */}
              <div
                className="absolute -bottom-8 -right-8 z-20 hidden items-center gap-4 glass-mesh-card p-5 shadow-xl md:flex animate-badge-float"
                style={{ animationDelay: "1.5s" }}
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500 shadow-lg shadow-emerald-500/30">
                  <Check className="h-5 w-5 text-white" strokeWidth={3} />
                </div>
                <div>
                  <p className="mb-0.5 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400">
                    Technical Review
                  </p>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">System Design: Excellence</p>
                </div>
              </div>
            </div>

            {/* Background accent */}
            <div className="absolute -bottom-20 -left-20 -z-10 h-64 w-64 animate-pulse rounded-full bg-blue-100/60 opacity-70 blur-3xl dark:bg-blue-500/10" />
          </div>
        </div>
      </div>
    </section>
  );
}

