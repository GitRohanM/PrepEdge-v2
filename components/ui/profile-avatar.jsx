'use client'

import Image from 'next/image'
import { useState } from 'react'
import { initials } from '@/lib/hiring/hiring'
import { cn } from '@/lib/utils'

export function ProfileAvatar({ src, name, alt, className, fallbackClassName, square = false, showInitials = square }) {
  const shape = square ? 'rounded-[1.1rem]' : 'rounded-full'

  const [failed, setFailed] = useState('')
  if (src && src !== failed) {
    return (
      <Image unoptimized width={96} height={96} onError={() => setFailed(src)}
        src={src}
        alt={alt || name || 'Profile photo'}
        className={cn('object-cover bg-slate-100', shape, className)}
      />
    )
  }

  return (
    <div
      className={cn(
        'flex items-center justify-center bg-gradient-to-br from-indigo-500 to-violet-600 font-extrabold text-white',
        shape,
        className,
        fallbackClassName
      )}
    >
      {showInitials ? initials(name) : name?.charAt(0)?.toUpperCase() || '?'}
    </div>
  )
}
