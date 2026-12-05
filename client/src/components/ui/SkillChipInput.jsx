import { useState, useEffect, useRef } from 'react'
import { X, Plus } from 'lucide-react'
import api from '../../services/api'

export default function SkillChipInput({ skills = [], onChange, placeholder = 'Add a skill...' }) {
  const [input, setInput] = useState('')
  const [suggestions, setSuggestions] = useState([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [error, setError] = useState('')
  const wrapperRef = useRef(null)

  // Fetch suggestions from backend
  useEffect(() => {
    if (!input.trim()) { setSuggestions([]); return }
    const timer = setTimeout(async () => {
      try {
        const res = await api.get(`/skills?q=${encodeURIComponent(input)}&limit=8`)
        setSuggestions(res.data.skills || [])
        setShowSuggestions(true)
      } catch { setSuggestions([]) }
    }, 250)
    return () => clearTimeout(timer)
  }, [input])

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e) => { if (!wrapperRef.current?.contains(e.target)) setShowSuggestions(false) }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const addSkill = async (val) => {
    const trimmed = (val || input).trim()
    if (!trimmed) return
    setError('')

    // Client-side duplicate check (case-insensitive)
    if (skills.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
      setError(`"${trimmed}" is already added`)
      setInput('')
      setShowSuggestions(false)
      return
    }

    // Validate via backend
    try {
      await api.post('/skills/validate', { skill: trimmed })
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid skill')
      return
    }

    if (skills.length >= 20) { setError('Maximum 20 skills allowed'); return }

    onChange([...skills, trimmed])
    setInput('')
    setSuggestions([])
    setShowSuggestions(false)
  }

  const remove = (s) => onChange(skills.filter((x) => x !== s))

  return (
    <div ref={wrapperRef}>
      <div className="flex flex-wrap gap-2 mb-2">
        {skills.map((s) => (
          <span key={s} className="flex items-center gap-1 rounded-full bg-indigo-100 px-3 py-1 text-xs font-medium text-primary">
            {s}
            <button type="button" onClick={() => remove(s)} className="hover:text-red-500 focus-visible:outline-none" aria-label={`Remove ${s}`}>
              <X size={12} />
            </button>
          </span>
        ))}
      </div>

      <div className="relative flex gap-2">
        <div className="relative flex-1">
          <input
            type="text"
            value={input}
            onChange={(e) => { setInput(e.target.value); setError('') }}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addSkill() } if (e.key === 'Escape') setShowSuggestions(false) }}
            onFocus={() => input.trim() && setShowSuggestions(true)}
            placeholder={placeholder}
            className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
            autoComplete="off"
          />
          {showSuggestions && suggestions.length > 0 && (
            <ul className="absolute z-50 mt-1 w-full rounded-xl border border-gray-200 bg-white shadow-lg overflow-hidden">
              {suggestions.map((s) => (
                <li key={s}>
                  <button
                    type="button"
                    onMouseDown={(e) => { e.preventDefault(); addSkill(s) }}
                    className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-indigo-50 hover:text-primary transition-colors"
                  >
                    {s}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <button
          type="button"
          onClick={() => addSkill()}
          className="flex items-center gap-1 rounded-xl bg-primary px-3 py-2 text-xs font-medium text-white hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <Plus size={14} /> Add
        </button>
      </div>

      {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
    </div>
  )
}
