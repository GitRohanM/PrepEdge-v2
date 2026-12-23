import Image from 'next/image';

export default function LogoIcon({ size = 40 }) {
  return <Image src="/mark.svg" width={size} height={size} unoptimized loading="eager" alt="" />;
}
