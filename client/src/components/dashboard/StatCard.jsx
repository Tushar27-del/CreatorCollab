import { motion } from 'framer-motion'

const configs = {
  projects:   { bg: 'bg-violet-50 dark:bg-violet-950/60', icon: '▶', label: 'My Projects' },
  tasks:      { bg: 'bg-emerald-50 dark:bg-emerald-950/50', icon: '✓', label: 'Tasks Assigned' },
  people:     { bg: 'bg-sky-50 dark:bg-sky-950/50', icon: '👥', label: 'People Connected' },
  portfolio:  { bg: 'bg-amber-50 dark:bg-amber-950/55', icon: '★', label: 'Portfolio Projects' },
}

export default function StatCard({ type, value }) {
  const { bg, icon, label } = configs[type] || configs.projects
  return (
    <div className={`flex items-center gap-4 rounded-card p-4 shadow-card ${bg}`}>
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/80 dark:bg-white/10 text-xl shadow-sm">
        {icon}
      </div>
      <div>
        <motion.p
          className="text-2xl font-bold text-gray-800 dark:text-white"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          {value ?? '—'}
        </motion.p>
        <p className="text-xs font-medium text-gray-600 dark:text-gray-200">{label}</p>
      </div>
    </div>
  )
}
