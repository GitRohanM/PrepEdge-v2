import { CardStack } from "@/components/ui/card-stack";

const features = [
  {
    id: 1,
    title: "Realistic mock interviews",
    description: "Voice and text simulations across behavioral, system design, and technical rounds.",
    imageSrc: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=1200&q=80",
  },
  {
    id: 2,
    title: "AI-powered feedback",
    description: "Get scored on clarity, structure, and depth — with concrete suggestions to improve.",
    imageSrc: "https://images.unsplash.com/photo-1677442136019-21780ecad995?auto=format&fit=crop&w=1200&q=80",
  },
  {
    id: 3,
    title: "Company-specific prep",
    description: "Tailored question banks from FAANG, unicorns, and 1,000+ companies you're targeting.",
    imageSrc: "https://images.unsplash.com/photo-1521737604893-d14cc237f11d?auto=format&fit=crop&w=1200&q=80",
  },
  {
    id: 4,
    title: "Speech & tone analysis",
    description: "Detect filler words, pacing, and confidence in your delivery, not just the words.",
    imageSrc: "https://images.unsplash.com/photo-1590602847861-f357a9332bbc?auto=format&fit=crop&w=1200&q=80",
  },
  {
    id: 5,
    title: "Resume optimizer",
    description: "Match your resume to any JD and surface the stories interviewers will dig into.",
    imageSrc: "https://images.unsplash.com/photo-1586281380349-632531db7ed4?auto=format&fit=crop&w=1200&q=80",
  },
  {
    id: 6,
    title: "Progress tracking",
    description: "Watch every metric improve session over session with a personal roadmap.",
    imageSrc: "https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=1200&q=80",
  },
];

export function Features() {
  return (
    <section id="features" className="flex flex-col justify-center py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <div className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">Features</div>
          <h2 className="mt-3 text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-semibold tracking-tight">
            Everything you need to walk in <span className="text-gradient">ready</span>.
          </h2>
          <p className="mt-3 sm:mt-4 text-sm sm:text-base text-muted-foreground">
            From the first practice question to the offer call, PrepEdge is the unfair advantage in your prep.
          </p>
        </div>

        <div className="mt-12">
          <CardStack items={features} autoAdvance intervalMs={3200} />
        </div>
      </div>
    </section>
  );
}

