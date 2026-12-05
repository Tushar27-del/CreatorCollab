// Format ISO date string to human-readable
export function formatDate(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

// Get time-of-day greeting
export function getGreeting(name = '') {
  const h = new Date().getHours()
  const part = h < 12 ? 'Morning' : h < 17 ? 'Afternoon' : 'Evening'
  return `Good ${part}${name ? `, ${name}` : ''}`
}

// Truncate text
export function truncate(str, max = 100) {
  if (!str) return ''
  return str.length > max ? str.slice(0, max) + '…' : str
}

// Map priority enum to display label
export const priorityLabel = { low: 'Low', medium: 'Medium', high: 'High' }

// Map difficulty enum to display label
export const difficultyLabel = {
  beginner_friendly: 'Beginner Friendly',
  intermediate: 'Intermediate',
  any_level: 'Any Level',
}

// Map task status enum to display label
export const statusLabel = {
  todo: 'To Do',
  in_progress: 'In Progress',
  in_review: 'In Review',
  done: 'Done',
}
