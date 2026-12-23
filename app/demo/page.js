import { redirect } from 'next/navigation';
import { DEMO, DEMO_LINK } from '@/lib/demo/mode';
import { DemoEntry } from '@/components/demo/DemoEntry';

export const metadata = { title: 'Demo' };

export default function DemoPage() {
  if (!DEMO) redirect(DEMO_LINK || '/');
  return <DemoEntry />;
}
