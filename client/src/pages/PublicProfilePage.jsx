import { useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { useFetch } from '../hooks/useFetch'
import { Avatar, Badge, ProgressBar, Skeleton } from '../components/ui/index.jsx'
import { ExternalLink } from 'lucide-react'
import WorkSamplesGallery from '../components/ui/WorkSamplesGallery'
import { useToast } from '../context/ToastContext'

export default function PublicProfilePage() {
  const { username } = useParams()
  const { data, loading, error } = useFetch(`/users/${username}`)
  const user = data?.user
  const { data: sampleData, loading: samplesLoading, error: sampleError } = useFetch(user ? `/users/${user._id}/samples` : '')
  const { addToast } = useToast()
  const samples = sampleData?.samples || []
  const portfolioItems = data?.portfolioItems || []

  useEffect(() => {
    if (sampleError) addToast(sampleError, 'error')
  }, [sampleError, addToast])

  if (loading) return (
    <div className="max-w-2xl mx-auto space-y-4">
      <Skeleton className="h-32 w-full" />
      <Skeleton className="h-48 w-full" />
    </div>
  )
  if (error || !user) return <div className="text-center py-20 text-gray-400">Creator not found</div>

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="bg-white rounded-card shadow-card p-6 flex flex-col sm:flex-row gap-6 items-start">
        <Avatar src={user.avatarUrl} name={user.displayName} size="xl" />
        <div className="flex-1 space-y-2">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl font-bold text-gray-800">{user.displayName}</h1>
            <Badge color="primary">{user.role || 'Creator'}</Badge>
            {user.openToWork && <Badge color="success">🟢 Open to Work</Badge>}
            {user.hiring && <Badge color="primary">🔵 Hiring</Badge>}
          </div>
          <p className="text-sm text-gray-500">@{user.username}</p>
          {user.headline && <p className="text-sm font-medium text-primary">{user.headline}</p>}
          <p className="text-sm text-gray-600">{user.bio || 'No bio yet.'}</p>
          <div className="flex flex-wrap gap-1 mt-2">
            {(user.skills || []).map((s) => <Badge key={s} color="primary">{s}</Badge>)}
          </div>
          <Badge color="default" className="capitalize mt-1">{user.experienceLevel}</Badge>
          {user.taskCharges?.length > 0 && (
            <div className="mt-3 space-y-2">
              <h2 className="text-sm font-semibold text-gray-700">Task charges</h2>
              {user.taskCharges.map((entry) => {
                const matchedSamples = samples.filter((sample) => sample.taskType.toLowerCase() === entry.taskName.toLowerCase())
                return (
                  <div key={`${entry.taskName}-${entry.unit}`} className="rounded-lg bg-gray-50 p-2">
                    <p className="text-sm text-gray-700">
                      {entry.taskName} - {entry.currency === 'INR' ? 'Rs' : entry.currency} {Number(entry.minCharge ?? entry.charge).toLocaleString('en-IN')}–{Number(entry.maxCharge ?? entry.charge).toLocaleString('en-IN')} / {entry.unit}
                    </p>
                    {matchedSamples.length > 0 && <WorkSamplesGallery samples={matchedSamples.slice(0, 1)} compact />}
                  </div>
                )
              })}
              <p className="text-xs text-gray-400">Displayed rates only; payments are not processed here.</p>
            </div>
          )}
          <div className="mt-3">
            <div className="flex justify-between text-xs text-gray-500 mb-1">
              <span>Level {user.gamificationLevel}</span>
              <span>{user.xp} / {user.xpToNext} XP</span>
            </div>
            <ProgressBar value={user.xp} max={user.xpToNext} />
          </div>
        </div>
      </div>

      {portfolioItems.length > 0 && (
        <section className="bg-white rounded-card shadow-card p-5">
          <h2 className="font-semibold text-gray-700 mb-3">Portfolio ({portfolioItems.length})</h2>
          <div className="space-y-3">
            {portfolioItems.map((item) => (
              <article key={item._id} className="rounded-xl border border-gray-200 p-3">
                <h3 className="text-sm font-semibold text-gray-800">{item.title}</h3>
                {item.roleOrContribution && <p className="mt-1 text-xs text-primary">{item.roleOrContribution}</p>}
                {item.description && <p className="mt-2 text-sm text-gray-600">{item.description}</p>}
                {item.summary && <p className="mt-2 text-sm text-gray-500">{item.summary}</p>}
                {item.tags?.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {item.tags.map((tag) => <Badge key={tag}>{tag}</Badge>)}
                  </div>
                )}
                {item.externalUrl && (
                  <a href={item.externalUrl} target="_blank" rel="noopener noreferrer"
                    className="mt-2 inline-flex items-center gap-1 text-sm text-primary hover:underline">
                    <ExternalLink size={14} /> View Work
                  </a>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      {user.portfolioLinks?.length > 0 && (
        <div className="bg-white rounded-card shadow-card p-5">
          <h2 className="font-semibold text-gray-700 mb-3">Portfolio Links</h2>
          <ul className="space-y-2">
            {user.portfolioLinks.map((link, i) => (
              <li key={i}>
                <a href={link} target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-2 text-sm text-primary hover:underline">
                  <ExternalLink size={14} />{link}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      <section className="bg-white rounded-card shadow-card p-5">
        <h2 className="font-semibold text-gray-700 mb-3">Work Samples</h2>
        {samplesLoading ? <Skeleton className="h-40 w-full" /> : <WorkSamplesGallery samples={samples} />}
      </section>
    </div>
  )
}
