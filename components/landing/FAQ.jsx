"use client";

import { useState, useEffect } from "react";
import { ChevronDown } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const faqs = [
  {
    q: "Is PrepEdge free?",
    a: "Yes — you can practice unlimited behavioral interviews on the free plan. Pro unlocks system design, technical drills, and detailed analytics.",
  },
  {
    q: "Can I upload my resume?",
    a: "Absolutely. Drop in a PDF or DOCX and PrepEdge tailors every question, follow-up, and feedback note to your background and target role.",
  },
  {
    q: "How does the AI generate questions?",
    a: "We blend a curated bank of 1,000+ real interview questions with LLaMA-powered generation against your resume, target company, and role level.",
  },
  {
    q: "Can I practice technical interviews?",
    a: "Yes — coding, system design, SQL, ML, and product cases. The coach grades your reasoning, not just the final answer.",
  },
  {
    q: "Will I get feedback?",
    a: "Every answer is scored on communication, confidence, structure, and technical depth — with concrete suggestions to apply on the next attempt.",
  },
  {
    q: "Do I need a webcam?",
    a: "Nope. You can practice over text, voice-only, or with video. Video unlocks body-language analysis but is fully optional.",
  },
];

const springEase = [0.16, 1, 0.3, 1];

export function FAQ() {
  const [openIndex, setOpenIndex] = useState(null);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setIsMobile(window.innerWidth < 640);
    const handleResize = () => setIsMobile(window.innerWidth < 640);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  return (
    <section id="faq" className="flex flex-col justify-center py-16 sm:py-20">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 w-full">
        <div className="text-center">
          <div className="text-xs font-semibold uppercase tracking-[0.18em] text-brand animate-badge-float">FAQ</div>
          <h2 className="mt-3 text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-semibold tracking-tight">
            Questions, <span className="text-gradient">answered</span>.
          </h2>
        </div>

        <div className="mt-10 flex flex-col items-center gap-3">
          {faqs.map((f, i) => {
            const isOpen = openIndex === i;
            return (
              <motion.div
                key={f.q}
                layout
                animate={{
                  width: isMobile ? "100%" : (isOpen ? "100%" : "92%"),
                  boxShadow: isOpen
                    ? "var(--shadow-elevated)"
                    : "var(--shadow-soft)",
                }}
                transition={{
                  layout: { duration: 0.4, ease: springEase },
                  width: { duration: 0.4, ease: springEase },
                  boxShadow: { duration: 0.35 },
                }}
                className="overflow-hidden glass-mesh-card px-5"
                style={{ width: isMobile ? "100%" : (isOpen ? "100%" : "92%") }}
              >
                <button
                  type="button"
                  onClick={() => setOpenIndex(isOpen ? null : i)}
                  className="flex w-full items-center justify-between py-5 text-left text-base font-semibold hover:no-underline focus:outline-none cursor-pointer"
                >
                  <span className="text-slate-900 dark:text-white">{f.q}</span>
                  <motion.span
                    animate={{ rotate: isOpen ? 180 : 0 }}
                    transition={{ duration: 0.3, ease: springEase }}
                    className="flex shrink-0 text-muted-foreground"
                  >
                    <ChevronDown className="h-4 w-4" />
                  </motion.span>
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{
                        height: "auto",
                        opacity: 1,
                        transition: {
                          height: { duration: 0.35, ease: springEase },
                          opacity: { duration: 0.25, delay: 0.05 },
                        },
                      }}
                      exit={{
                        height: 0,
                        opacity: 0,
                        transition: {
                          height: { duration: 0.3, ease: springEase },
                          opacity: { duration: 0.15 },
                        },
                      }}
                    >
                      <div className="pb-5 text-sm leading-relaxed text-slate-600 dark:text-zinc-400">
                        {f.a}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
