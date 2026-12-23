import Image from 'next/image';
import logo from '@/app/icon.svg'; // the browser tab shows the same picture

export default function LogoIcon({ size = 40 }) {
  return <Image src={logo} width={size} height={size} unoptimized loading="eager" alt="" />;
}
