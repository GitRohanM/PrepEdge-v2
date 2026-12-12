import { LogoCloud } from "@/components/ui/logo-cloud-3";

const logos = [
  {
    src: "https://svgl.app/library/nvidia-wordmark-light.svg",
    darkSrc: "https://svgl.app/library/nvidia-wordmark-dark.svg",
    alt: "Nvidia",
  },
  {
    src: "https://svgl.app/library/supabase_wordmark_light.svg",
    darkSrc: "https://svgl.app/library/supabase_wordmark_dark.svg",
    alt: "Supabase",
  },
  {
    src: "https://svgl.app/library/openai_wordmark_light.svg",
    darkSrc: "https://svgl.app/library/openai_wordmark_dark.svg",
    alt: "OpenAI",
  },
  {
    src: "https://svgl.app/library/turso-wordmark-light.svg",
    darkSrc: "https://svgl.app/library/turso-wordmark-dark.svg",
    alt: "Turso",
  },
  {
    src: "https://svgl.app/library/vercel_wordmark.svg",
    alt: "Vercel",
    invertDark: true,
  },
  {
    src: "https://svgl.app/library/github_wordmark_light.svg",
    alt: "GitHub",
    iconSrc: "/landing/github-icon.png",
    invertDark: true,
  },
  {
    src: "https://svgl.app/library/claude-ai-wordmark-icon_light.svg",
    darkSrc: "https://svgl.app/library/claude-ai-wordmark-icon_dark.svg",
    alt: "Claude AI",
  },
  {
    src: "https://svgl.app/library/clerk-wordmark-light.svg",
    darkSrc: "https://svgl.app/library/clerk-wordmark-dark.svg",
    alt: "Clerk",
  },
];

export function Brands() {
  return (
    <section className="border-y border-slate-200/50 dark:border-white/5 bg-transparent py-8 sm:py-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <p className="text-center text-[10px] sm:text-xs font-semibold uppercase tracking-[0.2em] text-slate-400 dark:text-zinc-500">
          Trusted by candidates who landed offers at
        </p>
        <div className="mt-6 sm:mt-10">
          <LogoCloud logos={logos} />
        </div>
      </div>
    </section>
  );
}

