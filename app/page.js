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
import { dashboardPath } from '@/lib/accounts/dashboard-path';
import './landing.css';

export default function HomePage() {
  const user = useVisitor();
  const [seated, setSeated] = useState(false);
  const dashboardHref = user && dashboardPath(user);

  function returnToChair() {
    setSeated(true);
    window.scrollTo({ top: 0 });
  }

  return (
    <div className="room-theme room-home">
      <Navbar user={user} />
      <main>
        <InterviewRoom dashboardHref={dashboardHref} seated={seated} onSeat={() => setSeated(true)} onLeave={() => setSeated(false)} />
        <Progress />
        <Voice />
        <Features />
        <Pricing user={user} />
        <ForTeams user={user} />
        <FAQ />
        <CTA dashboardHref={dashboardHref} onSeat={returnToChair} />
      </main>
      <Footer />
    </div>
  );
}
