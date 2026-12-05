import { useAuth } from '../context/AuthContext'
import { Avatar, Badge, ProgressBar } from '../components/ui/index.jsx'
import Button from '../components/ui/Button'
import { useNavigate } from 'react-router-dom'
import { useFetch } from '../hooks/useFetch'
import api from '../services/api'
import { useState } from 'react'
import { useToast } from '../context/ToastContext'

export default function ProfilePage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { data } = useFetch('/portfolio')
  const { data: appliedData, refetch: refetchApplied } = useFetch('/ai/suggestions?status=applied')
  const [undoing, setUndoing] = useState('')
  const { addToast } = useToast()
  const portfolioItems = data?.items || []
  const appliedSuggestions = appliedData?.suggestions || []

  if (!user) return null

  const undoSuggestion = async (suggestionId) => {
    setUndoing(suggestionId)
    try {
      await api.patch(`/ai/suggestions/${suggestionId}`, { action: 'revert' })
      await refetchApplied()
      addToast('Original profile text restored.')
    } catch (error) {
      addToast(error.response?.data?.message || 'Could not restore the original text.', 'error')
    } finally {
      setUndoing('')
    }
  }

  const profileSuggestion = (field) => appliedSuggestions.find(
    (suggestion) => suggestion.targetType === 'user' && suggestion.field === field,
  )

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-100">My Profile</h1>

      <div className="card p-6 flex flex-col sm:flex-row gap-6 items-start">
        <Avatar src={user.avatarUrl} name={user.displayName} size="xl" />
        <div className="flex-1 space-y-2">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-xl font-bold text-gray-800 dark:text-gray-100">{user.displayName}</h2>
            <Badge color="primary">{user.role || 'Creator'}</Badge>
            {user.openToWork && <Badge color="success">🟢 Open to Work</Badge>}
            {user.hiring && <Badge color="primary">🔵 Hiring</Badge>}
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400">@{user.username}</p>
          {user.headline && <p className="text-sm font-medium text-primary">{user.headline}</p>}
          <p className="text-sm text-gray-600 dark:text-gray-300">{user.bio || 'No bio yet. Add one in Settings.'}</p>
          {profileSuggestion('bio') && (
            <div className="flex items-center gap-2">
              <Badge color="primary">AI-assisted</Badge>
              <button type="button" disabled={Boolean(undoing)} onClick={() => undoSuggestion(profileSuggestion('bio')._id)}
                className="text-xs text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                {undoing === profileSuggestion('bio')._id ? 'Undoing…' : 'Undo bio'}
              </button>
            </div>
          )}
          {profileSuggestion('headline') && (
            <div className="flex items-center gap-2">
              <Badge color="primary">AI-assisted headline</Badge>
              <button type="button" disabled={Boolean(undoing)} onClick={() => undoSuggestion(profileSuggestion('headline')._id)}
                className="text-xs text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                Undo
              </button>
            </div>
          )}
          {user.experienceLevel && <Badge color="default" className="capitalize">{user.experienceLevel}</Badge>}
          <div className="flex flex-wrap gap-1 mt-2">
            {(user.skills || []).map((s) => <Badge key={s} color="primary">{s}</Badge>)}
          </div>
          {(user.interests || []).length > 0 && (
            <div className="flex flex-wrap gap-1 mt-2">
              {(user.interests || []).map((interest) => <Badge key={interest}>{interest}</Badge>)}
            </div>
          )}
          {['skills', 'interests'].filter((field) => profileSuggestion(field)).map((field) => (
            <div key={field} className="flex items-center gap-2">
              <Badge color="primary">AI-assisted {field}</Badge>
              <button type="button" disabled={Boolean(undoing)}
                onClick={() => undoSuggestion(profileSuggestion(field)._id)}
                className="text-xs text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                Undo
              </button>
            </div>
          ))}
          <div className="mt-3">
            <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400 mb-1">
              <span>Level {user.gamificationLevel || 1}</span>
              <span>{user.xp || 0} / {user.xpToNext || 500} XP</span>
            </div>
            <ProgressBar value={user.xp || 0} max={user.xpToNext || 500} />
          </div>
          <Button variant="outline" className="mt-3" onClick={() => navigate('/settings')}>
            Edit Profile
          </Button>
        </div>
      </div>

      {portfolioItems.length > 0 && (
        <div className="card p-6 space-y-3">
          <h2 className="font-semibold text-gray-700 dark:text-gray-200">Portfolio ({portfolioItems.length})</h2>
          <div className="space-y-2">
            {portfolioItems.map((item) => (
              <div key={item._id} className="flex items-center justify-between rounded-xl bg-gray-50 dark:bg-gray-700/50 px-4 py-3">
                <div>
                  <p className="text-sm font-medium text-gray-800 dark:text-gray-100">{item.title}</p>
                  {item.roleOrContribution && <p className="text-xs text-gray-500 dark:text-gray-400">{item.roleOrContribution}</p>}
                </div>
                {item.externalUrl && (
                  <a href={item.externalUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-primary hover:underline">View →</a>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
