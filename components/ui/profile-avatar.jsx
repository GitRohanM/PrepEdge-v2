import { cn } from '@/lib/utils'

export function ProfileAvatar({ src, name, className, fallbackClassName, square = false }) {
  const shape = square ? 'rounded-[1.1rem]' : 'rounded-full'

  if (src) {
    return (
      <img
        src={src}
        alt={name || 'Profile photo'}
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
      {name?.charAt(0)?.toUpperCase() || '?'}
    </div>
  )
}
