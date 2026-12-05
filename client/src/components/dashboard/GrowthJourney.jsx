import { ChevronRight, Check } from 'lucide-react'

const steps = [
  'Join a Project',
  'Contribute to Tasks',
  'Receive Feedback',
  'Complete Project',
  'Add to Portfolio',
  'Unlock New Opportunities',
]

export default function GrowthJourney({ currentStep = 1 }) {
  return (
    <div className="bg-white dark:bg-card-bg-dark rounded-card shadow-card dark:shadow-gray-900/20 p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-bold text-gray-800 dark:text-gray-100 text-sm">Your Growth Journey</h2>
        <ChevronRight size={16} className="text-gray-400 dark:text-gray-500" />
      </div>

      <ol className="space-y-3">
        {steps.map((label, i) => {
          const stepNum = i + 1
          const done = stepNum < currentStep
          const active = stepNum === currentStep

          return (
            <li key={stepNum} className="flex items-center gap-3">
              {/* Step indicator */}
              <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold
                ${done ? 'bg-success text-white' : active ? 'bg-primary text-white' : 'bg-gray-100 dark:bg-gray-700 text-gray-400 dark:text-gray-500'}`}>
                {done ? <Check size={12} /> : stepNum}
              </div>

              {/* Connector line */}
              <div className="flex flex-col flex-1">
                <span className={`text-xs ${active ? 'font-semibold text-gray-800 dark:text-gray-100' : done ? 'text-gray-500 dark:text-gray-400' : 'text-gray-400 dark:text-gray-500'}`}>
                  {label}
                </span>
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
