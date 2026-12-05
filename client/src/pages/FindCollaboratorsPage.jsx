import { useState, useEffect } from 'react'
import { Search } from 'lucide-react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { Avatar, Badge, Skeleton } from '../components/ui/index.jsx'
import Button from '../components/ui/Button'
import api from '../services/api'
import { useDebounce } from '../hooks/useDebounce'
import WorkSamplesGallery from '../components/ui/WorkSamplesGallery'
import { useToast } from '../context/ToastContext'

// Canonical skill chips for quick filtering
const SKILLS = ['Video Editing', 'Graphic Design', 'Content Writing', 'Research', 'Audio Editing', 'Social Media', 'Photography', 'Script Writing', 'Animation', 'UI/UX Design', 'Web Development', 'Motion Graphics']
const EXPERIENCE_LEVELS = ['beginner', 'intermediate', 'advanced']
const TASK_TYPES = ['Video Editing', 'Script Writing', 'Thumbnail Design', 'Voiceover', 'Sound Design', 'Animation', 'Social Media Management', 'SEO']

export default function FindCollaboratorsPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [query, setQuery] = useState(params.get('q') || '')
  const [selectedSkills, setSelectedSkills] = useState([])
  const [selectedExperience, setSelectedExperience] = useState([])
  const [minCharge, setMinCharge] = useState('')
  const [maxCharge, setMaxCharge] = useState('')
  const [selectedTask, setSelectedTask] = useState('')
  const [openToWork, setOpenToWork] = useState(false)
  const [creators, setCreators] = useState([])
  const [loading, setLoading] = useState(false)
  const { addToast } = useToast()
  const debouncedQuery = useDebounce(query, 400)

  const toggleSkill = (s) => setSelectedSkills((prev) =>
    prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]
  )

  const toggleExperience = (level) => setSelectedExperience((previous) =>
    previous.includes(level) ? previous.filter((item) => item !== level) : [...previous, level]
  )

  useEffect(() => {
    const fetchCreators = async () => {
      setLoading(true)
      try {
        const filters = {}
        if (debouncedQuery.trim()) filters.q = debouncedQuery.trim()
        if (selectedSkills.length) filters.skills = selectedSkills.join(',')
        if (selectedExperience.length) filters.experience = selectedExperience.join(',')
        if (minCharge !== '') filters.minCharge = minCharge
        if (maxCharge !== '') filters.maxCharge = maxCharge
        if (selectedTask) filters.task = selectedTask
        if (openToWork) filters.openToWork = 'true'
        const res = await api.get('/users', { params: filters })
        setCreators(res.data.users || [])
      } catch (err) {
        setCreators([])
        addToast(err.response?.data?.message || 'Could not load creators.', 'error')
      } finally {
        setLoading(false)
      }
    }
    fetchCreators()
  }, [debouncedQuery, selectedSkills, selectedExperience, minCharge, maxCharge, selectedTask, openToWork, addToast])

  const clearFilters = () => {
    setQuery('')
    setSelectedSkills([])
    setSelectedExperience([])
    setMinCharge('')
    setMaxCharge('')
    setSelectedTask('')
    setOpenToWork(false)
  }

  const hasFilters = Boolean(query || selectedSkills.length || selectedExperience.length || minCharge || maxCharge || selectedTask || openToWork)

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-800">Find Collaborators</h1>
        <p className="text-sm text-gray-500">Discover creators by skill, experience, availability, and rates</p>
      </div>

      <div className="relative max-w-lg">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          type="search" value={query} onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name or skill..."
          className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-9 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
        />
      </div>

      <div className="flex flex-wrap gap-2">
        {SKILLS.map((s) => (
          <button key={s} onClick={() => toggleSkill(s)}
            className={`rounded-full px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary
              ${selectedSkills.includes(s) ? 'bg-primary text-white' : 'bg-white text-gray-600 border border-gray-200 hover:border-primary hover:text-primary'}`}>
            {s}
          </button>
        ))}
      </div>

      <section className="grid gap-4 rounded-card bg-white p-4 shadow-card sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="mb-2 text-xs font-semibold text-gray-600">Experience</p>
          <div className="flex flex-wrap gap-2">
            {EXPERIENCE_LEVELS.map((level) => (
              <button key={level} type="button" onClick={() => toggleExperience(level)}
                aria-pressed={selectedExperience.includes(level)}
                className={`rounded-full border px-3 py-1 text-xs capitalize ${selectedExperience.includes(level) ? 'border-primary bg-primary text-white' : 'border-gray-200 text-gray-600'}`}>
                {level}
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-2 text-xs font-semibold text-gray-600">Task charges (Rs)</p>
          <div className="flex gap-2">
            <input type="number" min="0" step="0.01" value={minCharge} onChange={(e) => setMinCharge(e.target.value)}
              className="input-field min-w-0" placeholder="Min" aria-label="Minimum charge" />
            <input type="number" min="0" step="0.01" value={maxCharge} onChange={(e) => setMaxCharge(e.target.value)}
              className="input-field min-w-0" placeholder="Max" aria-label="Maximum charge" />
          </div>
          <select value={selectedTask} onChange={(e) => setSelectedTask(e.target.value)}
            className="input-field mt-2" aria-label="Filter charges by task">
            <option value="">Any task</option>
            {TASK_TYPES.map((task) => <option key={task} value={task}>{task}</option>)}
          </select>
        </div>
        <label className="flex items-start gap-2 text-sm text-gray-600">
          <input type="checkbox" checked={openToWork} onChange={(e) => setOpenToWork(e.target.checked)}
            className="mt-0.5 accent-primary" />
          Open to work
        </label>
        <div className="flex items-start justify-start lg:justify-end">
          <Button type="button" variant="outline" className="text-xs" disabled={!hasFilters} onClick={clearFilters}>
            Clear filters
          </Button>
        </div>
      </section>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array(6).fill(0).map((_, i) => <Skeleton key={i} className="h-40 w-full" />)}
        </div>
      ) : creators.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <p className="text-4xl mb-2">🔍</p>
          <p className="font-medium">No creators found</p>
          <p className="text-sm">Try adjusting your search or filters</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {creators.map((c) => (
            <div key={c._id} className="bg-white rounded-card shadow-card p-5 flex flex-col gap-3 cursor-pointer hover:shadow-md transition-shadow"
              onClick={(event) => {
                if (event.target.closest('a,button,video')) return
                navigate(`/creators/${c.username}`)
              }}>
              <div className="flex items-center gap-3">
                <Avatar src={c.avatarUrl} name={c.displayName} size="md" />
                <div>
                  <p className="font-semibold text-gray-800 text-sm">{c.displayName}</p>
                  <p className="text-xs text-gray-500">@{c.username}</p>
                </div>
              </div>
              <p className="text-xs text-gray-500 line-clamp-2">{c.bio || 'No bio yet.'}</p>
              <div className="flex flex-wrap gap-1">
                {(c.skills || []).map((s) => <Badge key={s} color="primary">{s}</Badge>)}
              </div>
              {c.experienceLevel && <Badge color="default" className="self-start capitalize">{c.experienceLevel}</Badge>}
              {c.taskCharges?.length > 0 && (
                <div className="space-y-2 border-t border-gray-100 pt-2">
                  {c.taskCharges.map((entry) => {
                    const matchedSamples = (c.workSamples || []).filter((sample) => sample.taskType.toLowerCase() === entry.taskName.toLowerCase())
                    return (
                      <div key={`${entry.taskName}-${entry.unit}`}>
                        <p className="text-xs font-medium text-gray-700">
                          {entry.taskName} - {entry.currency === 'INR' ? 'Rs' : entry.currency} {Number(entry.minCharge ?? entry.charge).toLocaleString('en-IN')}–{Number(entry.maxCharge ?? entry.charge).toLocaleString('en-IN')} / {entry.unit}
                        </p>
                        {matchedSamples.length > 0 && <WorkSamplesGallery samples={matchedSamples.slice(0, 1)} compact />}
                      </div>
                    )
                  })}
                </div>
              )}
              {(!c.taskCharges?.length) && c.workSamples?.length > 0 && (
                <WorkSamplesGallery samples={c.workSamples.slice(0, 1)} compact />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
