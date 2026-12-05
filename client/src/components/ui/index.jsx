// Avatar
export function Avatar({ src, name = '', size = 'md', className = '' }) {
  const sizes = { sm: 'h-8 w-8 text-xs', md: 'h-10 w-10 text-sm', lg: 'h-14 w-14 text-lg', xl: 'h-20 w-20 text-2xl' }
  const initials = name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()
  return src ? (
    <img src={src} alt={name} className={`rounded-full object-cover ${sizes[size]} ${className}`} />
  ) : (
    <div className={`rounded-full bg-indigo-100 dark:bg-indigo-900/30 text-primary font-semibold flex items-center justify-center ${sizes[size]} ${className}`}>
      {initials || '?'}
    </div>
  )
}

// Badge
const badgeColors = {
  default: 'bg-gray-100 text-gray-700',
  primary: 'bg-indigo-100 text-primary',
  success: 'bg-green-100 text-green-700',
  warning: 'bg-yellow-100 text-yellow-700',
  danger: 'bg-red-100 text-red-700',
}
export function Badge({ children, color = 'default', className = '' }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${badgeColors[color]} ${className}`}>
      {children}
    </span>
  )
}

// ProgressBar
export function ProgressBar({ value = 0, max = 100, className = '' }) {
  const pct = Math.min(100, Math.max(0, (value / max) * 100))
  return (
    <div className={`h-2 w-full rounded-full bg-indigo-100 dark:bg-indigo-900/30 overflow-hidden ${className}`} role="progressbar" aria-valuenow={value} aria-valuemax={max}>
      <div
        className="h-full rounded-full bg-primary transition-all duration-700"
        style={{ width: `${pct}%` }}
      />
    </div>
  )
}

// Card
export function Card({ children, className = '' }) {
  return (
    <div className={`bg-white rounded-card shadow-card ${className}`}>
      {children}
    </div>
  )
}

// Skeleton loader
export function Skeleton({ className = '' }) {
  return <div className={`animate-pulse rounded bg-gray-200 ${className}`} />
}

export function SkeletonCard() {
  return (
    <div className="bg-white rounded-card shadow-card p-4 space-y-3">
      <Skeleton className="h-4 w-3/4" />
      <Skeleton className="h-3 w-full" />
      <Skeleton className="h-3 w-5/6" />
      <Skeleton className="h-8 w-full mt-2" />
    </div>
  )
}
