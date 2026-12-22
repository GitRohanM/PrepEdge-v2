import Image from 'next/image';
import Link from 'next/link';
import Logo from '@/components/ui/logo';

export const metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <main className="room-theme empty-room">
      <Image src="/landing/room/seat.webp" width={1920} height={1080} alt="" unoptimized loading="eager" />
      <Logo />
      <div>
        <h1>There’s nobody in this room.</h1>
        <p>We couldn’t find that page. The link may be out of date.</p>
        <Link href="/" className="ink-button light-button">Back to home</Link>
      </div>
    </main>
  );
}
