import { useNavigate } from 'react-router-dom'
import { Avatar, Badge } from './index.jsx'
import Button from './Button'

export default function RecommendationCard({ rec, onInvite, inviting }) {
  const navigate = useNavigate()
  const scoreColor = rec.score >= 70 ? 'success' : rec.score >= 40 ? 'warning' : 'default'

  return (
    <div className="bg-white rounded-card shadow-card p-4 flex flex-col gap-3 border border-gray-100 hover:border-primary/30 transition-colors">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-3 cursor-pointer" onClick={() => navigate(`/creators/${rec.username}`)}>
          <Avatar src={rec.avatarUrl} name={rec.displayName} size="md" />
          <div>
            <p className="font-semibold text-gray-800 text-sm">{rec.displayName}</p>
            <p className="text-xs text-gray-500">@{rec.username}</p>
          </div>
        </div>
        <Badge color={scoreColor} className="shrink-0">{rec.score}% match</Badge>
      </div>

      {rec.bio && <p className="text-xs text-gray-500 line-clamp-2">{rec.bio}</p>}

      <div className="flex flex-wrap gap-1">
        {(rec.skills || []).slice(0, 4).map((s) => <Badge key={s} color="primary">{s}</Badge>)}
        {(rec.skills || []).length > 4 && <Badge color="default">+{rec.skills.length - 4}</Badge>}
      </div>

      {rec.taskCharges?.length > 0 && (
        <div className="space-y-1">
          {rec.taskCharges.map((entry) => (
            <p key={`${entry.taskName}-${entry.unit}`} className="text-xs text-gray-600">
              {entry.taskName} - {entry.currency === 'INR' ? 'Rs' : entry.currency} {Number(entry.minCharge ?? entry.charge).toLocaleString('en-IN')}–{Number(entry.maxCharge ?? entry.charge).toLocaleString('en-IN')} / {entry.unit}
            </p>
          ))}
        </div>
      )}

      {rec.explanation && (
        <p className="text-xs text-gray-400 italic border-l-2 border-indigo-200 pl-2">{rec.explanation}</p>
      )}

      <div className="flex gap-2 mt-1">
        <Button variant="outline" className="flex-1 text-xs" onClick={() => navigate(`/creators/${rec.username}`)}>
          View Profile
        </Button>
        {onInvite && (
          <Button className="flex-1 text-xs" onClick={() => onInvite(rec)} loading={inviting === rec._id}>
            Invite
          </Button>
        )}
      </div>
    </div>
  )
}
