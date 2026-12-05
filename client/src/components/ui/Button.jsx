const variants = {
  primary: 'bg-primary text-white hover:bg-indigo-700 focus-visible:ring-primary',
  secondary: 'bg-indigo-50 text-primary hover:bg-indigo-100 focus-visible:ring-primary dark:bg-indigo-900/40 dark:text-indigo-200 dark:hover:bg-indigo-800/60',
  outline: 'border border-primary text-primary hover:bg-indigo-50 focus-visible:ring-primary dark:border-indigo-400 dark:text-indigo-200 dark:hover:bg-indigo-900/30',
  destructive: 'bg-red-500 text-white hover:bg-red-600 focus-visible:ring-red-500',
  ghost: 'text-gray-600 hover:bg-gray-100 focus-visible:ring-gray-400 dark:text-gray-200 dark:hover:bg-gray-700',
}

export default function Button({
  children,
  variant = 'primary',
  className = '',
  disabled,
  loading,
  ...props
}) {
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium
        transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2
        disabled:opacity-50 disabled:cursor-not-allowed
        ${variants[variant]} ${className}`}
      disabled={disabled || loading}
      {...props}
    >
      {loading && (
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
      )}
      {children}
    </button>
  )
}
