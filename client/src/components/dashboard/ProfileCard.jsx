import { Avatar, ProgressBar, Badge } from '../ui/index.jsx'

export default function ProfileCard({ user, profileStrength = 0 }) {
  if (!user) return null
  const { displayName, username, role, gamificationLevel, xp, xpToNext, avatarUrl } = user
  return (
    <div className="bg-white dark:bg-card-bg-dark rounded-card shadow-card dark:shadow-gray-900/20 p-5">
      <div className="flex flex-col items-center text-center gap-2">
        <Avatar src={avatarUrl} name={displayName} size="xl" />
        <div>
          <p className="font-bold text-gray-800 dark:text-gray-100 text-lg">{displayName}</p>
          <p className="text-sm text-gray-500 dark:text-gray-400">@{username}</p>
          <Badge color="primary" className="mt-1">{role || 'Creator'}</Badge>
        </div>
      </div>

      <div className="mt-4">
        <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400 mb-1">
          <span>Level {gamificationLevel}</span>
          <span>{xp} / {xpToNext} XP</span>
        </div>
        <ProgressBar value={xp} max={xpToNext} />
      </div>

      <div className="mt-4 rounded-xl border border-indigo-100 bg-indigo-50/60 p-3 dark:border-indigo-800/50 dark:bg-indigo-900/15">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-gray-700 dark:text-gray-200">Profile strength</span>
          <span className="font-bold text-indigo-700 dark:text-indigo-300">{profileStrength}%</span>
        </div>
        <ProgressBar value={profileStrength} className="mt-2" />
      </div>

      <div className="mt-4 rounded-xl bg-gray-50 dark:bg-gray-700/30 px-4 py-3">
        <p className="text-xs text-gray-500 dark:text-gray-400 italic text-center">
          "Keep creating, keep collaborating, keep growing."
        </p>
      </div>
    </div>
  )
}
