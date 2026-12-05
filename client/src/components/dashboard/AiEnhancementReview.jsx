import { useMemo, useState } from 'react'
import { ArrowRight, Check, Sparkles } from 'lucide-react'
import { Badge, Skeleton } from '../ui/index.jsx'
import Button from '../ui/Button'
import api from '../../services/api'
import { useToast } from '../../context/ToastContext'

const fieldLabels = {
  bio: 'Bio',
  headline: 'Headline',
  skills: 'Skills',
  interests: 'Interests',
  description: 'Portfolio description',
  summary: 'Portfolio summary',
  tags: 'Portfolio tags',
  roleOrContribution: 'Portfolio role',
}

function displayValue(value) {
  if (Array.isArray(value)) return value.length ? value.join(', ') : 'Not set'
  return value || 'Not set'
}

export default function AiEnhancementReview({ data, loading, error, onRefresh, profileStrength = 0 }) {
  const suggestions = data?.suggestions || []
  const [selected, setSelected] = useState([])
  const [saving, setSaving] = useState(false)
  const [requestError, setRequestError] = useState('')
  const { addToast } = useToast()
  const followUpQuestions = useMemo(
    () => [...new Set(suggestions.flatMap((suggestion) => suggestion.followUpQuestions || []))].slice(0, 3),
    [suggestions],
  )

  const resolve = async (id, action) => {
    setSaving(true)
    setRequestError('')
    try {
      await api.patch(`/ai/suggestions/${id}`, { action })
      setSelected((current) => current.filter((value) => value !== id))
      await onRefresh()
      window.dispatchEvent(new Event('ai:suggestions:updated'))
      addToast(action === 'accept' ? 'Suggestion applied.' : 'Suggestion dismissed.')
    } catch (requestErr) {
      setRequestError(requestErr.response?.data?.message || 'Could not update this suggestion. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const applySelected = async (ids = selected) => {
    if (!ids.length) return
    setSaving(true)
    setRequestError('')
    try {
      const { data: result } = await api.post('/ai/suggestions/accept-all', { suggestionIds: ids })
      setSelected([])
      await onRefresh()
      window.dispatchEvent(new Event('ai:suggestions:updated'))
      addToast(result.skipped?.length ? 'Some suggestions could not be applied because the fields changed.' : `${result.applied} suggestions applied.`)
    } catch (requestErr) {
      setRequestError(requestErr.response?.data?.message || 'Could not apply suggestions. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const dismissAll = async () => {
    setSaving(true)
    setRequestError('')
    try {
      await Promise.all(suggestions.map((suggestion) => api.patch(`/ai/suggestions/${suggestion._id}`, { action: 'dismiss' })))
      setSelected([])
      await onRefresh()
      addToast('Suggestions dismissed.')
    } catch (requestErr) {
      setRequestError(requestErr.response?.data?.message || 'Could not dismiss suggestions. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section id="ai-enhancement-review" aria-live="polite" className="overflow-hidden rounded-card border border-indigo-100 bg-white shadow-card dark:border-gray-700 dark:bg-gray-800">
      <div className="bg-gradient-to-r from-sidebar-bg to-sidebar-end p-5 text-white sm:p-6">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15">
            <Sparkles size={20} aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-200">Profile studio</p>
            <h2 className="mt-1 text-lg font-bold">Profile suggestions</h2>
            <p className="mt-1 text-sm text-indigo-100">Review every smart suggestion before it reaches your profile.</p>
          </div>
          {suggestions.length > 0 && <Badge color="default" className="ml-auto bg-white/15 text-white">{suggestions.length} ready</Badge>}
        </div>
      </div>

      <div className="space-y-4 p-4 sm:p-6">
        {loading && <div className="space-y-3"><Skeleton className="h-24 w-full" /><Skeleton className="h-24 w-full" /></div>}
        {error && (
          <div role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-600">
            <p>{error}</p>
            <Button variant="outline" className="mt-3" onClick={onRefresh}>Retry</Button>
          </div>
        )}
        {requestError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-600">{requestError}</p>}

        {!loading && !error && suggestions.length === 0 && (
          <div className="rounded-xl bg-gray-50 px-4 py-6 text-center dark:bg-gray-700/40">
            <Check size={22} className="mx-auto mb-2 text-green-600" />
            <p className="text-sm font-semibold text-gray-700 dark:text-gray-200">
              {profileStrength >= 70 ? 'Your profile looks great' : 'No new suggestions are ready yet'}
            </p>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              {profileStrength >= 70 ? 'Keep your work and interests up to date.' : 'Enhancements will appear here after preparation.'}
            </p>
          </div>
        )}

        {!loading && suggestions.map((suggestion) => (
          <article key={suggestion._id} className="rounded-xl border border-gray-100 p-4 dark:border-gray-700">
            <label className="flex items-center gap-2 text-sm font-semibold text-gray-800 dark:text-gray-100">
              <input type="checkbox" checked={selected.includes(suggestion._id)}
                disabled={saving || suggestion.validationFailed}
                onChange={(event) => setSelected((current) => event.target.checked
                  ? [...current, suggestion._id]
                  : current.filter((id) => id !== suggestion._id))}
                className="h-4 w-4 accent-primary focus-visible:ring-2 focus-visible:ring-primary" />
              {fieldLabels[suggestion.field] || suggestion.field}
              <Badge color="default">Smart suggestion</Badge>
              {suggestion.validationFailed && <Badge color="warning">Needs review</Badge>}
            </label>
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              <div className="rounded-lg bg-gray-50 p-3 dark:bg-gray-700/40">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">Before</p>
                <p className="mt-1 whitespace-pre-wrap break-words text-sm text-gray-600 dark:text-gray-300">{displayValue(suggestion.originalValue)}</p>
              </div>
              <div className="rounded-lg bg-indigo-50/70 p-3 dark:bg-indigo-900/20">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">Suggestion</p>
                <p className="mt-1 whitespace-pre-wrap break-words text-sm text-gray-700 dark:text-gray-200">{displayValue(suggestion.suggestedValue)}</p>
              </div>
            </div>
            <div className="mt-3 flex justify-end">
              <Button variant="ghost" disabled={saving} onClick={() => resolve(suggestion._id, 'dismiss')}>Dismiss</Button>
            </div>
          </article>
        ))}

        {followUpQuestions.length > 0 && (
          <div className="rounded-xl bg-amber-50/70 p-4 dark:bg-amber-900/10">
            <p className="text-xs font-semibold text-gray-700 dark:text-gray-200">Add a little more detail for an even better profile</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {followUpQuestions.map((question) => (
                <a key={question} href={question.toLowerCase().includes('portfolio') ? '/portfolio' : '/settings'}
                  className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs text-primary shadow-sm hover:bg-indigo-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:bg-gray-800">
                  {question}<ArrowRight size={12} />
                </a>
              ))}
            </div>
          </div>
        )}

        {suggestions.length > 0 && (
          <div className="flex flex-wrap justify-end gap-2 border-t border-gray-100 pt-4 dark:border-gray-700">
            <Button variant="ghost" disabled={saving} onClick={dismissAll}>Dismiss all</Button>
            <Button variant="outline" disabled={saving || selected.length === 0} onClick={applySelected}>
              Apply selected ({selected.length})
            </Button>
            <Button disabled={saving || !suggestions.some((suggestion) => !suggestion.validationFailed)} loading={saving}
              onClick={() => applySelected(suggestions.map((suggestion) => suggestion._id))}>
              Apply all
            </Button>
          </div>
        )}
      </div>
    </section>
  )
}
