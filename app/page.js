'use client';

import { Navbar, useVisitor } from '@/components/landing/Navbar';
import { Hero } from '@/components/landing/Hero';
import { Brands } from '@/components/landing/Brands';
import { Features } from '@/components/landing/Features';
import { InteractiveDemo } from '@/components/landing/InteractiveDemo';
import { Testimonials } from '@/components/landing/Testimonials';
import { FAQ } from '@/components/landing/FAQ';
import { CTA } from '@/components/landing/CTA';
import { Footer } from '@/components/landing/Footer';
import { dashboardPath } from '@/lib/dashboard-path';

export default function HomePage() {
  const user = useVisitor();
  const ctaHref = user ? dashboardPath(user) : '/signup';
  return (
    <>
      <Navbar user={user} />
      <main>
        <Hero user={user} ctaHref={ctaHref} />
        <Brands />
        <Features />
        <InteractiveDemo />
        <Testimonials />
        <FAQ />
        <CTA user={user} ctaHref={ctaHref} />
      </main>
      <Footer />
    </>
  );
}
