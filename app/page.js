'use client';

import { useState } from 'react';
import { Navbar, useVisitor } from '@/components/landing/Navbar';
import { InterviewRoom } from '@/components/landing/InterviewRoom';
import { Progress } from '@/components/landing/Progress';
import { Voice } from '@/components/landing/Voice';
import { Features } from '@/components/landing/Features';
import { ForTeams } from '@/components/landing/ForTeams';
import { Pricing } from '@/components/landing/Pricing';
import { FAQ } from '@/components/landing/FAQ';
import { CTA } from '@/components/landing/CTA';
import { Footer } from '@/components/landing/Footer';
import { dashboardPath } from '@/lib/dashboard-path';
import '@fontsource-variable/archivo/wdth.css';
import './landing.css';

export default function HomePage() {
  const user = useVisitor();
  const [seated, setSeated] = useState(false);
  const ctaHref = user ? dashboardPath(user) : '/signup';

  function returnToChair() {
    setSeated(true);
    window.scrollTo({ top: 0 });
  }

  return (
    <div className="room-home">
      <Navbar user={user} />
      <main>
        <InterviewRoom user={user} ctaHref={ctaHref} seated={seated} onSeat={() => setSeated(true)} onLeave={() => setSeated(false)} />
        <Progress />
        <Voice />
        <Features />
        <Pricing user={user} />
        <ForTeams user={user} />
        <FAQ />
        <CTA onSeat={returnToChair} />
      </main>
      <Footer />
    </div>
  );
}
