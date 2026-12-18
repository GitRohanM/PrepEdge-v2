'use client';

import { Navbar, useVisitor } from '@/components/landing/Navbar';
import { Hero } from '@/components/landing/Hero';
import { RoleStrip } from '@/components/landing/RoleStrip';
import { Features } from '@/components/landing/Features';
import { InteractiveDemo } from '@/components/landing/InteractiveDemo';
import { Testimonials } from '@/components/landing/Testimonials';
import { Pricing } from '@/components/landing/Pricing';
import { ForTeams } from '@/components/landing/ForTeams';
import { FAQ } from '@/components/landing/FAQ';
import { CTA } from '@/components/landing/CTA';
import { Footer } from '@/components/landing/Footer';
import { dashboardPath } from '@/lib/dashboard-path';
import './landing.css';

export default function HomePage() {
  const user = useVisitor();
  const ctaHref = user ? dashboardPath(user) : '/signup';
  return (
    <>
      <Navbar user={user} />
      <main className="landing">
        <Hero user={user} ctaHref={ctaHref} />
        <RoleStrip />
        <InteractiveDemo />
        <Features />
        <ForTeams user={user} />
        <Pricing user={user} />
        <Testimonials />
        <FAQ />
        <CTA user={user} ctaHref={ctaHref} />
      </main>
      <Footer />
    </>
  );
}
