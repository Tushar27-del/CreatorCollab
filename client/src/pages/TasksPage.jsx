import { useEffect, useState } from 'react'
import { CalendarDays, CheckCircle2, CheckSquare, Circle, Clock3 } from 'lucide-react'
import { Badge, Skeleton } from '../components/ui/index.jsx'
import { useFetch } from '../hooks/useFetch'
import { priorityLabel, statusLabel } from '../utils/helpers'
import api from '../services/api'
import { useToast } from '../context/ToastContext'
import { useAuth } from '../context/AuthContext'
import { createAuthenticatedSocket } from '../services/socket'

const priorityColor = { high: 'danger', medium: 'warning', low: 'success' }
const STATUS_FILTERS = ['all', 'todo', 'in_progress', 'in_review', 'done']

export default function TasksPage() {
  const { data, loading, error } = useFetch('/tasks/mine')
  const [filter, setFilter] = useState('all')
  const [tasks, setTasks] = useState([])
  const [updatingTaskIds, setUpdatingTaskIds] = useState([])
  const { addToast } = useToast()
  const { user } = useAuth()

  useEffect(() => {
    if (data?.tasks) setTasks(data.tasks)
  }, [data])

  useEffect(() => {
    const socket = createAuthenticatedSocket()
    const syncTask = (task) => {
      const assigneeId = typeof task.assignee === 'object' ? task.assignee?._id : task.assignee
      const creatorId = typeof task.createdBy === 'object' ? task.createdBy?._id : task.createdBy
      const currentUserId = user?._id == null ? null : String(user._id)
      setTasks((current) => {
        const remaining = current.filter((existing) => existing._id !== task._id)
        if (
          !currentUserId ||
          (String(assigneeId) !== currentUserId && String(creatorId) !== currentUserId)
        ) return remaining
        return [task, ...remaining].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      })
      window.dispatchEvent(new Event('tasks:updated'))
    }
    socket.on('task:updated', syncTask)
    socket.connect()
    return () => socket.disconnect()
  }, [user?._id])

  const filtered = filter === 'all' ? tasks : tasks.filter((t) => t.status === filter)
  const completedCount = tasks.filter((task) => task.status === 'done').length
  const activeCount = tasks.filter((task) => task.status === 'in_progress').length
  const reviewCount = tasks.filter((task) => task.status === 'in_review').length
  const completion = tasks.length ? Math.round((completedCount / tasks.length) * 100) : 0

  const updateStatus = async (taskId, status) => {
    const previousTask = tasks.find((task) => task._id === taskId)
    if (!previousTask || previousTask.status === status) return

    setUpdatingTaskIds((ids) => [...ids, taskId])
    setTasks((current) => current.map((task) => (
      task._id === taskId ? { ...task, status } : task
    )))
    try {
      const { data: result } = await api.patch(`/tasks/${taskId}`, { status })
      if (result.task) {
        setTasks((current) => current.map((task) => (
          task._id === taskId ? { ...task, ...result.task } : task
        )))
      }
      window.dispatchEvent(new Event('tasks:updated'))
      addToast(`Task moved to ${statusLabel[status]}.`)
    } catch (err) {
      setTasks((current) => current.map((task) => (
        task._id === taskId ? { ...task, status: previousTask.status } : task
      )))
      addToast(err.response?.data?.message || 'Could not update task. Please try again.', 'error')
    } finally {
      setUpdatingTaskIds((ids) => ids.filter((id) => id !== taskId))
    }
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#171B46] via-[#282D70] to-[#5546A8] p-6 sm:p-8 text-white shadow-lg">
        <div className="absolute -right-12 -top-20 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-indigo-200">Your workspace</p>
            <h1 className="mt-2 text-3xl font-bold">My Tasks</h1>
            <p className="mt-2 text-sm text-indigo-100">Track tasks assigned to you and tasks you’ve assigned across projects.</p>
          </div>
          <div className="min-w-40 rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur">
            <div className="flex items-center justify-between text-xs text-indigo-100">
              <span>Overall progress</span><span>{completion}%</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/20">
              <div className="h-full rounded-full bg-emerald-300 transition-all" style={{ width: `${completion}%` }} />
            </div>
            <p className="mt-2 text-xs text-indigo-100">{completedCount} of {tasks.length} completed</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'Total tasks', value: tasks.length, icon: CheckSquare, color: 'text-indigo-600 bg-indigo-50' },
          { label: 'In progress', value: activeCount, icon: Clock3, color: 'text-amber-600 bg-amber-50' },
          { label: 'In review', value: reviewCount, icon: Circle, color: 'text-sky-600 bg-sky-50' },
          { label: 'Completed', value: completedCount, icon: CheckCircle2, color: 'text-emerald-600 bg-emerald-50' },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm dark:border-gray-700 dark:bg-gray-800">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-gray-500 dark:text-gray-400">{label}</span>
              <span className={`flex h-8 w-8 items-center justify-center rounded-xl ${color}`}><Icon size={16} /></span>
            </div>
            <p className="mt-3 text-2xl font-bold text-gray-800 dark:text-gray-100">{loading ? '—' : value}</p>
          </div>
        ))}
      </div>

      <div className="flex gap-1 overflow-x-auto rounded-2xl border border-gray-100 bg-white p-1.5 shadow-sm dark:border-gray-700 dark:bg-gray-800">
        {STATUS_FILTERS.map((s) => (
          <button key={s} onClick={() => setFilter(s)}
            className={`rounded-xl px-4 py-2.5 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary
              ${filter === s ? 'bg-primary text-white shadow-sm' : 'text-gray-500 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700'}`}>
            {s === 'all' ? `All (${tasks.length})` : `${statusLabel[s]} (${tasks.filter((task) => task.status === s).length})`}
          </button>
        ))}
      </div>

      {loading && <div className="space-y-3">{Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}</div>}
      {error && <p className="text-red-500 text-sm">{error}</p>}

      {!loading && filtered.length === 0 && (
        <div className="rounded-3xl border border-dashed border-gray-200 bg-white py-16 text-center text-gray-400 dark:border-gray-700 dark:bg-gray-800">
          <CheckSquare size={42} className="mx-auto mb-3 opacity-30" />
          <p className="font-semibold text-gray-600 dark:text-gray-300">{filter === 'all' ? 'You’re all caught up' : `No ${statusLabel[filter]} tasks`}</p>
          <p className="mt-1 text-sm">Tasks assigned to you or created by you for your project members will show up here.</p>
        </div>
      )}

      {!loading && filtered.length > 0 && (
        <div className="space-y-3">
          {filtered.map((t) => (
            <div key={t._id} className="flex flex-col gap-4 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:flex-row sm:items-center sm:justify-between dark:border-gray-700 dark:bg-gray-800">
              <div className="flex-1 min-w-0">
                <p className={`font-semibold text-sm ${t.status === 'done' ? 'text-gray-400 line-through' : 'text-gray-800 dark:text-gray-100'}`}>{t.title}</p>
                <div className="mt-2 flex items-center gap-x-3 gap-y-1 flex-wrap">
                  {t.project?.title && <span className="text-xs text-gray-500 dark:text-gray-400">📁 {t.project.title}</span>}
                  <span className="text-xs text-gray-500 dark:text-gray-400">
                    {t.assignee?.displayName
                      ? `Assigned to ${String(t.assignee._id) === String(user?._id) ? 'you' : t.assignee.displayName}`
                      : 'Unassigned'}
                  </span>
                  {t.dueDate && <span className="inline-flex items-center gap-1 text-xs text-gray-400"><CalendarDays size={13} /> Due {new Date(t.dueDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>}
                </div>
              </div>
              <div className="flex items-center gap-2 self-end shrink-0 sm:self-auto">
                <Badge color={priorityColor[t.priority]}>{priorityLabel[t.priority]}</Badge>
                <select value={t.status} onChange={(e) => updateStatus(t._id, e.target.value)}
                  disabled={updatingTaskIds.includes(t._id)}
                  aria-label={`Update status for ${t.title}`}
                  className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-medium text-gray-700 focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:cursor-wait disabled:opacity-60 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100">
                  {Object.entries(statusLabel).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
