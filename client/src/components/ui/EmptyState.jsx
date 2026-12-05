import Button from './Button'

export function EmptyState({ icon: Icon, title, description, actionLabel, onAction }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center text-gray-400">
      {Icon && <Icon size={48} className="mb-3 opacity-30" />}
      <p className="font-semibold text-gray-600">{title}</p>
      {description && <p className="text-sm mt-1">{description}</p>}
      {actionLabel && onAction && (
        <Button className="mt-4" onClick={onAction}>{actionLabel}</Button>
      )}
    </div>
  )
}

export function ErrorPanel({ message = 'Something went wrong', onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <p className="text-4xl mb-2">⚠️</p>
      <p className="font-semibold text-gray-700">{message}</p>
      {onRetry && (
        <Button variant="outline" className="mt-4" onClick={onRetry}>Try again</Button>
      )}
    </div>
  )
}
