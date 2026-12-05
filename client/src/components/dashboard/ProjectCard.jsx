import { useNavigate } from 'react-router-dom'
import { Users, Calendar } from 'lucide-react'
import Button from '../ui/Button'
import { Badge } from '../ui/index.jsx'

const platformMeta = {
  youtube:   { label: 'YouTube', bg: '#FF0000', text: 'YT' },
  instagram: { label: 'Instagram', bg: 'linear-gradient(45deg,#f09433,#e6683c,#dc2743,#cc2366,#bc1888)', text: 'IG' },
  podcast:   { label: 'Podcast', bg: '#1a1a2e', text: '🎙' },
  other:     { label: 'Other', bg: '#6366f1', text: '◆' },
}

const difficultyMeta = {
  beginner_friendly: { label: 'Beginner Friendly', color: 'success' },
  intermediate:      { label: 'Intermediate', color: 'warning' },
  any_level:         { label: 'Any Level', color: 'default' },
}

export default function ProjectCard({ project }) {
  const navigate = useNavigate()
  const plat = project.platform === 'other' && project.customPlatform
    ? { ...platformMeta.other, text: project.customPlatform.slice(0, 2).toUpperCase() }
    : platformMeta[project.platform] || platformMeta.other
  const diff = difficultyMeta[project.difficultyLevel] || difficultyMeta.any_level

  return (
    <div className="flex flex-col rounded-card bg-white dark:bg-card-bg-dark shadow-card dark:shadow-gray-900/20 overflow-hidden">
      {/* Top image strip */}
      <div className="flex h-[75px] items-center justify-between px-4"
        style={{ background: typeof plat.bg === 'string' && plat.bg.startsWith('linear') ? plat.bg : plat.bg }}>
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/20 dark:bg-gray-700/30 text-white font-bold text-sm">
          {plat.text}
        </div>
        <span className="mr-auto ml-2 text-sm font-medium text-white">{project.customPlatform || plat.label}</span>
        <Badge color={diff.color}>{diff.label}</Badge>
      </div>

      <div className="flex flex-col flex-1 p-4 gap-2">
        <h3 className="font-bold text-gray-800 dark:text-gray-100 text-sm leading-snug">{project.title}</h3>
        <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-2">{project.description}</p>

        {/* Skill tags */}
        <div className="flex flex-wrap gap-1 mt-1">
          {project.requiredSkills?.map((s) => (
            <span key={s} className="rounded-full bg-indigo-50 dark:bg-indigo-900/30 px-2 py-0.5 text-[11px] text-primary dark:text-indigo-200 font-medium">
              {s}
            </span>
          ))}
        </div>

        {/* Footer */}
        <div className="mt-auto pt-3 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
          <span className="flex items-center gap-1">
            <Users size={12} /> {project.members}/{project.maxMembers} members
          </span>
          <span className="flex items-center gap-1">
            <Calendar size={12} /> {project.duration}
          </span>
        </div>

        <Button className="w-full mt-2 text-xs" onClick={() => navigate(`/projects/${project._id}`)}>
          View Project
        </Button>
      </div>
    </div>
  )
}
