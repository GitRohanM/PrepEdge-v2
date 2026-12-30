export function Card({
  children,
  className = '',
  hover = false,
  style,
  onClick,
}) {
  return (
    <div
      className={`card-base ${hover ? 'card-hover' : ''} ${className}`}
      style={style}
      onClick={onClick}
    >
      {children}
    </div>
  )
}
