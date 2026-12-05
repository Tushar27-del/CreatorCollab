import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import Button from '../components/ui/Button'
import SkillChipInput from '../components/ui/SkillChipInput'
import api from '../services/api'

const PLATFORMS = ['youtube', 'instagram', 'podcast', 'other']
const DIFFICULTIES = ['beginner_friendly', 'intermediate', 'any_level']
const DIFFICULTY_LABELS = { beginner_friendly: 'Beginner Friendly', intermediate: 'Intermediate', any_level: 'Any Level' }

export default function CreateProjectPage() {
  const navigate = useNavigate()
  const { id } = useParams()
  const isEditing = Boolean(id)
  const [form, setForm] = useState({
    title: '', description: '', goals: '', platform: 'other', customPlatform: '',
    difficultyLevel: 'any_level', maxMembers: 5, duration: '',
    visibility: 'public', requiredSkills: [],
  })
  const [loading, setLoading] = useState(isEditing)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  useEffect(() => {
    if (!id) return
    let active = true
    api.get(`/projects/${id}`).then((res) => {
      if (!active) return
      const project = res.data.project
      setForm({
        title: project.title || '',
        description: project.description || '',
        goals: project.goals || '',
        platform: project.platform || 'other',
        customPlatform: project.customPlatform || '',
        difficultyLevel: project.difficultyLevel || 'any_level',
        maxMembers: project.maxMembers || 5,
        duration: project.duration || '',
        visibility: project.visibility || 'public',
        requiredSkills: project.requiredSkills || [],
      })
    }).catch((err) => {
      if (active) setError(err.response?.data?.message || 'Failed to load project')
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [id])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.title.trim()) { setError('Title is required'); return }
    if (form.platform === 'other' && !form.customPlatform.trim()) {
      setError('Enter the platform name')
      return
    }
    setError(''); setSaving(true)
    try {
      const payload = {
        ...form,
        customPlatform: form.platform === 'other' ? form.customPlatform.trim() : '',
      }
      const res = isEditing
        ? await api.patch(`/projects/${id}`, payload)
        : await api.post('/projects', payload)
      navigate(`/projects/${res.data.project._id}`)
    } catch (err) {
      setError(err.response?.data?.message || `Failed to ${isEditing ? 'update' : 'create'} project`)
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <p className="text-sm text-gray-500">Loading project...</p>

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-800">{isEditing ? 'Edit Project' : 'Create Project'}</h1>
        <p className="text-sm text-gray-500">{isEditing ? 'Update your project details' : 'Start a new collaboration'}</p>
      </div>

      {error && <div role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600">{error}</div>}

      <form onSubmit={handleSubmit} className="bg-white rounded-card shadow-card p-6 space-y-5">
        {/* Title */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="title">Project Title *</label>
          <input id="title" required value={form.title} onChange={(e) => set('title', e.target.value)}
            className="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
            placeholder="e.g. Educational YouTube Series" />
        </div>

        {/* Description */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="desc">Description</label>
          <textarea id="desc" rows={3} value={form.description} onChange={(e) => set('description', e.target.value)}
            className="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 resize-none"
            placeholder="What is this project about?" />
        </div>

        {/* Goals */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="goals">Goals</label>
          <textarea id="goals" rows={2} value={form.goals} onChange={(e) => set('goals', e.target.value)}
            className="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 resize-none"
            placeholder="What do you want to achieve?" />
        </div>

        {/* Platform + Difficulty */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="platform">Platform</label>
            <select id="platform" value={form.platform} onChange={(e) => set('platform', e.target.value)}
              className="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 capitalize">
              {PLATFORMS.map((p) => <option key={p} value={p} className="capitalize">{p === 'other' ? 'Other' : p}</option>)}
            </select>
            {form.platform === 'other' && (
              <input aria-label="Custom platform name" required maxLength={50} value={form.customPlatform}
                onChange={(e) => set('customPlatform', e.target.value)}
                className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                placeholder="Type the platform name" />
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="difficulty">Difficulty</label>
            <select id="difficulty" value={form.difficultyLevel} onChange={(e) => set('difficultyLevel', e.target.value)}
              className="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40">
              {DIFFICULTIES.map((d) => <option key={d} value={d}>{DIFFICULTY_LABELS[d]}</option>)}
            </select>
          </div>
        </div>

        {/* Max members + Duration */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="maxMembers">Max Members</label>
            <input id="maxMembers" type="number" min={2} max={20} value={form.maxMembers} onChange={(e) => set('maxMembers', Number(e.target.value))}
              className="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="duration">Duration</label>
            <input id="duration" value={form.duration} onChange={(e) => set('duration', e.target.value)}
              className="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
              placeholder="e.g. 2 weeks" />
          </div>
        </div>

        {/* Required Skills */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Required Skills</label>
          <SkillChipInput skills={form.requiredSkills} onChange={(s) => set('requiredSkills', s)} />
        </div>

        {/* Visibility */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Visibility</label>
          <div className="flex gap-4">
            {['public', 'private'].map((v) => (
              <label key={v} className="flex items-center gap-2 cursor-pointer">
                <input type="radio" name="visibility" value={v} checked={form.visibility === v} onChange={() => set('visibility', v)}
                  className="accent-primary" />
                <span className="text-sm capitalize">{v}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="flex gap-3 pt-2">
          <Button type="submit" loading={saving}>{isEditing ? 'Save Changes' : 'Create Project'}</Button>
          <Button type="button" variant="ghost" onClick={() => navigate('/projects')}>Cancel</Button>
        </div>
      </form>
    </div>
  )
}
