import { Star } from 'lucide-react'
import { Avatar, Badge, Skeleton } from '../components/ui/index.jsx'
import { useFetch } from '../hooks/useFetch'
import { useAuth } from '../context/AuthContext'

function StarRating({ rating }) {
  return (
    <div className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={14} className={n <= rating ? 'text-yellow-400 fill-yellow-400' : 'text-gray-200 fill-gray-200'} />
      ))}
    </div>
  )
}

export default function FeedbackPage() {
  const { user } = useAuth()
  const { data, loading } = useFetch('/feedback/received')
  const feedback = data?.feedback || []

  const avgRating = feedback.length
    ? (feedback.reduce((s, f) => s + f.rating, 0) / feedback.length).toFixed(1)
    : null

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Feedback</h1>
          <p className="text-sm text-gray-500">Reviews from your collaborations</p>
        </div>
        {avgRating && (
          <div className="flex items-center gap-2 bg-white rounded-card shadow-card px-4 py-2">
            <Star size={18} className="text-yellow-400 fill-yellow-400" />
            <span className="font-bold text-gray-800">{avgRating}</span>
            <span className="text-sm text-gray-500">avg · {feedback.length} review{feedback.length !== 1 ? 's' : ''}</span>
          </div>
        )}
      </div>

      {loading && (
        <div className="space-y-3">
          {Array(3).fill(0).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)}
        </div>
      )}

      {!loading && feedback.length === 0 && (
        <div className="text-center py-20 text-gray-400">
          <Star size={48} className="mx-auto mb-3 opacity-30" />
          <p className="font-medium">No feedback yet</p>
          <p className="text-sm">Complete a project to give and receive feedback</p>
        </div>
      )}

      {!loading && feedback.length > 0 && (
        <div className="space-y-3">
          {feedback.map((f) => (
            <div key={f._id} className="bg-white rounded-card shadow-card p-5 flex gap-4">
              <Avatar src={f.author?.avatarUrl} name={f.author?.displayName} size="md" className="shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <p className="font-semibold text-gray-800 text-sm">{f.author?.displayName}</p>
                    <p className="text-xs text-gray-400">@{f.author?.username}</p>
                  </div>
                  <StarRating rating={f.rating} />
                </div>
                {f.comment && <p className="text-sm text-gray-600 mt-2">{f.comment}</p>}
                {f.project?.title && (
                  <Badge color="default" className="mt-2">📁 {f.project.title}</Badge>
                )}
                <p className="text-xs text-gray-400 mt-1">{new Date(f.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
