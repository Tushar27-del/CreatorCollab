import { FolderOpen, CheckSquare, Star, Trophy, Briefcase, Zap } from 'lucide-react'
import { useFetch } from '../hooks/useFetch'
import { Skeleton, ProgressBar } from '../components/ui/index.jsx'

const STEPS = [
  { label: 'Join a Project',          desc: 'Become a member of at least one project',     icon: FolderOpen,   key: 'projectsJoined',    target: 1  },
  { label: 'Contribute to Tasks',     desc: 'Complete your first assigned task',            icon: CheckSquare,  key: 'tasksCompleted',    target: 1  },
  { label: 'Receive Feedback',        desc: 'Get feedback from a collaborator',             icon: Star,         key: 'feedbackReceived',  target: 1  },
  { label: 'Complete a Project',      desc: 'Be part of a project marked as completed',     icon: Trophy,       key: 'projectsCompleted', target: 1  },
  { label: 'Add to Portfolio',        desc: 'Showcase your work in your portfolio',         icon: Briefcase,    key: 'portfolioCount',    target: 1  },
  { label: 'Unlock New Opportunities',desc: 'You\'ve completed the full growth journey!',   icon: Zap,          key: null,                target: null },
]

export default function GrowthPage() {
  const { data, loading } = useFetch('/dashboard/growth')

  if (loading) return (
    <div className="max-w-2xl mx-auto space-y-4">
      {Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-20 w-full" />)}
    </div>
  )

  const stats = data?.stats || {}
  const growthStep = data?.growthStep ?? 1

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-100">Growth Journey</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">Your progress updates automatically as you work</p>
      </div>

      {/* Growth Steps */}
      <div className="rounded-card bg-white p-6 shadow-card dark:bg-card-bg-dark">
        <h2 className="mb-5 font-bold text-gray-800 dark:text-gray-100">Journey Steps</h2>
        <ol className="space-y-4">
          {STEPS.map((step, i) => {
            const stepNum = i + 1
            const done = growthStep > stepNum
            const active = growthStep === stepNum
            const value = step.key ? (stats[step.key] ?? 0) : null
            const Icon = step.icon

            return (
              <li key={stepNum} className="flex items-start gap-4">
                {/* Circle */}
                <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold mt-0.5
                  ${done ? 'bg-green-500 text-white' : active ? 'bg-primary text-white' : 'bg-gray-100 text-gray-400 dark:bg-gray-700 dark:text-gray-300'}`}>
                  {done ? '✓' : <Icon size={16} />}
                </div>

                {/* Content */}
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <p className={`text-sm font-semibold ${done ? 'text-gray-500 line-through dark:text-gray-400' : active ? 'text-gray-800 dark:text-gray-100' : 'text-gray-400 dark:text-gray-500'}`}>
                      {step.label}
                    </p>
                    {value !== null && (
                      <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${done || (value >= step.target) ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-200' : 'bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-300'}`}>
                        {value} / {step.target}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-gray-400 dark:text-gray-500">{step.desc}</p>
                  {/* Progress bar for active step */}
                  {active && step.target && (
                    <div className="mt-2">
                      <ProgressBar value={Math.min(value, step.target)} max={step.target} />
                    </div>
                  )}
                </div>
              </li>
            )
          })}
        </ol>
      </div>
    </div>
  )
}
