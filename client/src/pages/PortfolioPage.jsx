import { useState } from 'react'
import { Briefcase, Plus, Trash2, ExternalLink } from 'lucide-react'
import Button from '../components/ui/Button'
import { Skeleton } from '../components/ui/index.jsx'
import { useFetch } from '../hooks/useFetch'
import api from '../services/api'
import { useToast } from '../context/ToastContext'
import { Badge } from '../components/ui/index.jsx'

export default function PortfolioPage() {
  const { data, loading, refetch } = useFetch('/portfolio')
  const { data: appliedData, refetch: refetchApplied } = useFetch('/ai/suggestions?status=applied')
  const items = data?.items || []
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ title: '', description: '', roleOrContribution: '', summary: '', tags: '', externalUrl: '' })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [undoing, setUndoing] = useState('')
  const { addToast } = useToast()
  const appliedSuggestions = appliedData?.suggestions || []

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  const handleAdd = async (e) => {
    e.preventDefault()
    if (!form.title.trim()) { setError('Title is required'); return }
    setSaving(true); setError('')
    try {
      await api.post('/portfolio', { ...form, tags: form.tags.split(',').map((tag) => tag.trim()).filter(Boolean) })
      setForm({ title: '', description: '', roleOrContribution: '', summary: '', tags: '', externalUrl: '' })
      setShowForm(false)
      refetch()
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to add')
    } finally { setSaving(false) }
  }

  const undoSuggestion = async (suggestionId) => {
    setUndoing(suggestionId)
    try {
      await api.patch(`/ai/suggestions/${suggestionId}`, { action: 'revert' })
      await Promise.all([refetch(), refetchApplied()])
      addToast('Original portfolio text restored.')
    } catch (err) {
      addToast(err.response?.data?.message || 'Could not restore the original text.', 'error')
    } finally {
      setUndoing('')
    }
  }

  const itemSuggestion = (itemId, field) => appliedSuggestions.find((suggestion) => (
    suggestion.targetType === 'portfolioItem' &&
    String(suggestion.targetId) === String(itemId) &&
    suggestion.field === field
  ))

  const handleDelete = async (id) => {
    if (!confirm('Remove this portfolio item?')) return
    await api.delete(`/portfolio/${id}`)
    refetch()
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Portfolio</h1>
          <p className="text-sm text-gray-500">Showcase your completed work</p>
        </div>
        <Button onClick={() => setShowForm((s) => !s)}><Plus size={16} /> Add Work</Button>
      </div>

      {showForm && (
        <form onSubmit={handleAdd} className="bg-white rounded-card shadow-card p-6 space-y-4">
          {error && <p className="text-sm text-red-500">{error}</p>}
          {[
            { id: 'title', label: 'Title *', placeholder: 'e.g. YouTube Series' },
            { id: 'roleOrContribution', label: 'Your Role', placeholder: 'e.g. Video Editor' },
            { id: 'externalUrl', label: 'Link (optional)', placeholder: 'https://...' },
          ].map(({ id, label, placeholder }) => (
            <div key={id}>
              <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
              <input value={form[id]} onChange={(e) => set(id, e.target.value)}
                placeholder={placeholder}
                className="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
            </div>
          ))}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <textarea rows={3} value={form.description} onChange={(e) => set('description', e.target.value)}
              className="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 resize-none"
              placeholder="Describe your contribution..." />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Summary (optional)</label>
            <textarea rows={2} value={form.summary} onChange={(e) => set('summary', e.target.value)}
              className="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 resize-none"
              placeholder="A short overview of this work..." />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Tags (comma-separated, up to 6)</label>
            <input value={form.tags} onChange={(e) => set('tags', e.target.value)}
              className="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
              placeholder="e.g. editing, education, video" />
          </div>
          <div className="flex gap-3">
            <Button type="submit" loading={saving}>Save</Button>
            <Button type="button" variant="ghost" onClick={() => setShowForm(false)}>Cancel</Button>
          </div>
        </form>
      )}

      {loading && <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">{Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-40 w-full" />)}</div>}

      {!loading && items.length === 0 && !showForm ? (
        <div className="text-center py-20 text-gray-400">
          <Briefcase size={48} className="mx-auto mb-3 opacity-30" />
          <p className="font-medium">Your portfolio is empty</p>
          <p className="text-sm">Complete projects and add them here to build your profile</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {items.map((item) => (
            <div key={item._id} className="bg-white rounded-card shadow-card p-5 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <p className="font-semibold text-gray-800">{item.title}</p>
                <button onClick={() => handleDelete(item._id)} className="text-gray-400 hover:text-red-500 shrink-0">
                  <Trash2 size={15} />
                </button>
              </div>
              {item.roleOrContribution && <p className="text-xs text-primary font-medium">{item.roleOrContribution}</p>}
              {item.aiAssistedFields?.length > 0 && <Badge color="primary">AI-assisted</Badge>}
              {item.description && <p className="text-xs text-gray-500 line-clamp-3">{item.description}</p>}
              {item.summary && <p className="text-xs text-gray-500">{item.summary}</p>}
              {item.tags?.length > 0 && <div className="flex flex-wrap gap-1">{item.tags.map((tag) => <Badge key={tag}>{tag}</Badge>)}</div>}
              {item.aiAssistedFields?.map((field) => {
                const suggestion = itemSuggestion(item._id, field)
                return suggestion ? (
                  <button key={field} type="button" disabled={Boolean(undoing)} onClick={() => undoSuggestion(suggestion._id)}
                    className="mr-2 text-xs text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                    {undoing === suggestion._id ? 'Restoring…' : `Undo AI ${field}`}
                  </button>
                ) : null
              })}
              {item.project?.title && <p className="text-xs text-gray-400">Project: {item.project.title}</p>}
              {item.externalUrl && (
                <a href={item.externalUrl} target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-1 text-xs text-primary hover:underline">
                  <ExternalLink size={12} /> View Work
                </a>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
