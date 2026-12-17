import Logo from '@/components/ui/logo';
import { LoaderCircle } from 'lucide-react';

export default function Loading() {
  return <div role="status" className="status-page"><Logo noLink /><LoaderCircle aria-label="Loading" size={25} className="animate-spin text-brand" /></div>;
}
