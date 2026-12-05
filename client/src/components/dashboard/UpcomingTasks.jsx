import { useNavigate } from 'react-router-dom'
import { Badge } from '../ui/index.jsx'
import { Skeleton } from '../ui/index.jsx'

const priorityConfig = {
  high:   { color: 'danger',  dot: 'bg-red-500' },
  medium: { color: 'warning', dot: 'bg-yellow-400' },
  low:    { color: 'success', dot: 'bg-gray-300' },
}

export default function UpcomingTasks({ tasks = [], loading = false, error = null }) {
  const navigate = useNavigate()

  return (
    <div className="bg-white dark:bg-card-bg-dark rounded-card shadow-card dark:shadow-gray-900/20 p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-bold text-gray-800 dark:text-gray-100 text-sm">Upcoming Tasks</h2>
        <button
          className="text-xs text-primary font-medium hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
          onClick={() => navigate('/tasks')}
        >
          View All →
        </button>
      </div>

      {loading && (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-10 w-full" />)}
        </div>
      )}

      {error && <p className="text-xs text-red-500">{error}</p>}

      {!loading && !error && tasks.length === 0 && (
        <p className="text-xs text-gray-400 dark:text-gray-500 text-center py-4">No upcoming tasks 🎉</p>
      )}

      {!loading && !error && (
        <ul className="divide-y divide-gray-100 dark:divide-gray-700">
          {tasks.map((task) => {
            const { dot, color } = priorityConfig[task.priority] || priorityConfig.low
            return (
              <li key={task._id} className="flex items-center justify-between py-3 gap-3">
                <div className="flex items-start gap-2">
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${dot}`} aria-hidden="true" />
                  <div>
                    <p className="text-xs font-medium text-gray-800 dark:text-gray-100 leading-snug">{task.title}</p>
                    <p className="text-[11px] text-gray-400 dark:text-gray-500">{task.dueLabel}</p>
                  </div>
                </div>
                <Badge color={color} className="shrink-0 capitalize">{task.priority}</Badge>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
