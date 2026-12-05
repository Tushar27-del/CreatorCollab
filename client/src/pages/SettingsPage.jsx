import { useState, useRef, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import Button from '../components/ui/Button'
import SkillChipInput from '../components/ui/SkillChipInput'
import WorkSamplesGallery from '../components/ui/WorkSamplesGallery'
import MultiTypeUploader from '../components/ui/MultiTypeUploader'
import { FileText, Upload, Trash2, Download, Eye, Plus, X } from 'lucide-react'
import api from '../services/api'
import { useToast } from '../context/ToastContext'

const EXPERIENCE_LEVELS = ['beginner', 'intermediate', 'advanced']
const TASK_OPTIONS = [
  'Video Editing', 'Script Writing', 'Thumbnail Design', 'UI/UX Design', 'Voiceover',
  'Sound Design', 'Animation', 'Social Media Management', 'SEO', 'Other',
]
const CHARGE_UNITS = ['per task', 'per hour', 'per project']

function toTaskChargeRows(charges = []) {
  return charges.map((entry) => ({
    taskOption: TASK_OPTIONS.includes(entry.taskName) && entry.taskName !== 'Other' ? entry.taskName : 'Other',
    customTaskName: TASK_OPTIONS.includes(entry.taskName) ? '' : entry.taskName,
    minCharge: String(entry.minCharge ?? entry.charge ?? ''),
    maxCharge: String(entry.maxCharge ?? entry.charge ?? ''),
    currency: entry.currency || 'INR',
    unit: entry.unit || 'per task',
  }))
}

export default function SettingsPage() {
  const { user, setUser } = useAuth()
  const { addToast } = useToast()
  const [form, setForm] = useState({
    displayName: user?.displayName || '',
    bio: user?.bio || '',
    headline: user?.headline || '',
    skills: user?.skills || [],
    interests: user?.interests || [],
    experienceLevel: user?.experienceLevel || 'beginner',
    profileVisibility: user?.profileVisibility || 'public',
    openToWork: user?.openToWork || false,
    hiring: user?.hiring || false,
    taskCharges: toTaskChargeRows(user?.taskCharges || []),
  })
  const [saving, setSaving] = useState(false)
  const [aiMode, setAiMode] = useState(user?.aiEnhanceMode || 'suggest')
  const [aiSettingsSaving, setAiSettingsSaving] = useState(false)
  const [aiSettingsMessage, setAiSettingsMessage] = useState('')
  const [aiSettingsError, setAiSettingsError] = useState('')
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')
  const [resumeUploading, setResumeUploading] = useState(false)
  const [resumeMsg, setResumeMsg] = useState('')
  const fileInputRef = useRef(null)
  const [samples, setSamples] = useState([])
  const [samplesLoading, setSamplesLoading] = useState(true)
  const [editingSample, setEditingSample] = useState(null)
  const [sampleEditForm, setSampleEditForm] = useState({ title: '', description: '', taskType: '', toolsUsed: '' })
  const [sampleEditSaving, setSampleEditSaving] = useState(false)

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  useEffect(() => {
    let active = true
    api.get('/users/me/samples')
      .then((res) => { if (active) setSamples(res.data.samples || []) })
      .catch((err) => { if (active) addToast(err.response?.data?.message || 'Could not load work samples.', 'error') })
      .finally(() => { if (active) setSamplesLoading(false) })
    return () => { active = false }
  }, [addToast])

  const handleSave = async (e) => {
    e.preventDefault()
    const taskCharges = []
    const seenTasks = new Set()
    for (const row of form.taskCharges) {
      const taskName = (row.taskOption === 'Other' ? row.customTaskName : row.taskOption).trim()
      const minCharge = row.minCharge === '' ? NaN : Number(row.minCharge)
      const maxCharge = row.maxCharge === '' ? NaN : Number(row.maxCharge)
      const normalizedTask = taskName.toLocaleLowerCase()
      if (!taskName || taskName.length > 60) {
        setError('Choose a task or enter a custom task name (up to 60 characters).')
        return
      }
      if (!Number.isFinite(minCharge) || !Number.isFinite(maxCharge) || minCharge < 0 || maxCharge < 0) {
        setError('Enter non-negative minimum and maximum charges for each task.')
        return
      }
      if (minCharge > maxCharge) {
        setError(`For "${taskName}", the minimum charge must not exceed the maximum.`)
        return
      }
      if (seenTasks.has(normalizedTask)) {
        setError(`"${taskName}" is listed more than once. Remove the duplicate task.`)
        return
      }
      seenTasks.add(normalizedTask)
      taskCharges.push({ taskName, minCharge, maxCharge, currency: row.currency || 'INR', unit: row.unit })
    }

    setSaving(true); setMsg(''); setError('')
    try {
      const res = await api.patch('/users/me', { ...form, taskCharges })
      setUser((current) => ({ ...current, ...res.data.user }))
      setForm((current) => ({ ...current, taskCharges: toTaskChargeRows(res.data.user.taskCharges || []) }))
      setMsg('Profile updated successfully!')
    } catch (err) {
      setError(err.response?.data?.message || 'Update failed')
    } finally { setSaving(false) }
  }

  const handleSampleUpload = async ({ type, workType, title, description, toolsUsed, files, linkUrl, isPublic, onProgress }) => {
    const body = new FormData()
    body.append('title', title)
    body.append('description', description)
    body.append('taskType', workType)
    body.append('workType', workType)
    body.append('toolsUsed', toolsUsed)
    body.append('sampleType', type)
    body.append('isPublic', String(isPublic))
    if (type === 'link') body.append('url', linkUrl)
    else body.append('file', files[0])

    const res = await api.post(`/users/me/samples?type=${encodeURIComponent(type)}`, body, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (progress) => {
        if (progress.total) onProgress(Math.round((progress.loaded * 100) / progress.total))
      },
    })
    setSamples((current) => [res.data.sample, ...current])
    addToast('Work sample uploaded.')
  }

  const handleSampleDelete = async (sample) => {
    if (!confirm(`Delete "${sample.title}"?`)) return
    try {
      await api.delete(`/users/me/samples/${sample._id}`)
      setSamples((current) => current.filter(({ _id }) => _id !== sample._id))
      if (editingSample?._id === sample._id) setEditingSample(null)
      addToast('Work sample deleted.')
    } catch (err) {
      addToast(err.response?.data?.message || 'Could not delete this work sample.', 'error')
    }
  }

  const startSampleEdit = (sample) => {
    setEditingSample(sample)
    setSampleEditForm({
      title: sample.title || '',
      description: sample.description || '',
      taskType: sample.taskType || '',
      toolsUsed: sample.toolsUsed || '',
    })
  }

  const handleSampleEdit = async (event) => {
    event.preventDefault()
    setSampleEditSaving(true)
    try {
      const res = await api.patch(`/users/me/samples/${editingSample._id}`, sampleEditForm)
      setSamples((current) => current.map((sample) => sample._id === editingSample._id ? res.data.sample : sample))
      setEditingSample(null)
      addToast('Work sample updated.')
    } catch (err) {
      addToast(err.response?.data?.message || 'Could not update this work sample.', 'error')
    } finally {
      setSampleEditSaving(false)
    }
  }

  const handleAiModeChange = async (mode) => {
    setAiMode(mode)
    setAiSettingsSaving(true)
    setAiSettingsMessage('')
    setAiSettingsError('')
    try {
      await api.patch('/users/me/ai-settings', { aiEnhanceMode: mode })
      setUser((current) => ({ ...current, aiEnhanceMode: mode }))
      setAiSettingsMessage('AI enhancement preference saved.')
    } catch (err) {
      setAiMode(user?.aiEnhanceMode || 'suggest')
      setAiSettingsError(err.response?.data?.message || 'Could not save your preference.')
    } finally {
      setAiSettingsSaving(false)
    }
  }

  const handleResumeUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const ext = file.name.split('.').pop().toLowerCase()
    if (!['pdf', 'doc', 'docx'].includes(ext)) {
      setResumeMsg('Only PDF, DOC, DOCX files are allowed')
      return
    }
    setResumeUploading(true); setResumeMsg('')
    try {
      const fd = new FormData()
      fd.append('resume', file)
      const res = await api.post('/resume', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
      setUser((u) => ({ ...u, resumeUrl: res.data.resumeUrl, resumeOriginalName: res.data.originalName }))
      setResumeMsg('Resume uploaded successfully!')
    } catch (err) {
      setResumeMsg(err.response?.data?.message || 'Upload failed')
    } finally { setResumeUploading(false) }
  }

  const handleResumeDelete = async () => {
    if (!confirm('Delete your resume?')) return
    try {
      await api.delete('/resume')
      setUser((u) => ({ ...u, resumeUrl: null, resumeOriginalName: null }))
      setResumeMsg('Resume deleted.')
    } catch { setResumeMsg('Delete failed') }
  }

  const viewResume = async () => {
    if (!user?.resumeUrl) return
    if (!/\.pdf$/i.test(user.resumeOriginalName || user.resumeUrl)) {
      setResumeMsg('In-browser preview is available for PDF resumes. Download this file to view it.')
      return
    }

    setResumeMsg('')
    const previewWindow = window.open('', '_blank')
    if (!previewWindow) {
      setResumeMsg('Allow pop-ups to preview your resume.')
      return
    }
    previewWindow.opener = null

    try {
      const token = localStorage.getItem('cc_token')
      if (!token) throw new Error('Please log in again')
      const filename = user.resumeUrl.split('/').pop()
      const response = await fetch(`/api/v1/resume/file/${encodeURIComponent(filename)}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!response.ok) {
        const err = await response.json().catch(() => ({}))
        throw new Error(err.message || 'Failed to load resume')
      }

      const url = window.URL.createObjectURL(await response.blob())
      previewWindow.location.href = url
      window.setTimeout(() => window.URL.revokeObjectURL(url), 60_000)
    } catch (err) {
      previewWindow.close()
      setResumeMsg(err.message || 'Failed to preview resume')
    }
  }

  const downloadResume = async () => {
    if (!user?.resumeUrl) return
    setResumeMsg('')
    try {
      const token = localStorage.getItem('cc_token')
      if (!token) { setResumeMsg('Please log in again'); return }
      const filename = user.resumeUrl.split('/').pop()
      const response = await fetch(`/api/v1/resume/file/${filename}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!response.ok) {
        const err = await response.json().catch(() => ({}))
        throw new Error(err.message || 'Download failed')
      }
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = user.resumeOriginalName || 'resume.pdf'
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
    } catch (err) { setResumeMsg(err.message || 'Download failed') }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-100">Settings</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">Manage your profile and preferences</p>
      </div>

      <form onSubmit={handleSave} className="card p-6 space-y-5">
        <h2 className="font-semibold text-gray-700 dark:text-gray-200">Edit Profile</h2>

        {msg && <p className="text-sm text-green-600 bg-green-50 dark:bg-green-900/20 rounded-lg px-4 py-2">{msg}</p>}
        {error && <p className="text-sm text-red-600 bg-red-50 dark:bg-red-900/20 rounded-lg px-4 py-2">{error}</p>}

        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Display Name</label>
          <input value={form.displayName} onChange={(e) => set('displayName', e.target.value)}
            className="input-field" />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Headline</label>
          <input value={form.headline || user?.headline || ''} onChange={(e) => set('headline', e.target.value)}
            className="input-field" placeholder="A short line about the work you do" />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Bio</label>
          <textarea rows={3} value={form.bio} onChange={(e) => set('bio', e.target.value)}
            className="input-field resize-none"
            placeholder="Tell others about yourself..." />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Skills</label>
          <SkillChipInput skills={form.skills} onChange={(s) => set('skills', s)} />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Interests</label>
          <SkillChipInput skills={form.interests} onChange={(s) => set('interests', s)} placeholder="Add interest..." />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Experience Level</label>
          <select value={form.experienceLevel} onChange={(e) => set('experienceLevel', e.target.value)}
            className="input-field capitalize">
            {EXPERIENCE_LEVELS.map((l) => <option key={l} value={l} className="capitalize">{l}</option>)}
          </select>
        </div>

        <div className="space-y-3">
          <div>
            <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300">Task charges</h3>
            <p className="text-xs text-gray-400">Set a minimum and maximum rate for each type of work. Payments are not processed here.</p>
          </div>
          {form.taskCharges.map((row, index) => (
            <div key={index} className="grid gap-2 rounded-xl border border-gray-200 p-3 sm:grid-cols-[1.2fr_1fr_1fr_1fr_auto]">
              <div className="space-y-2">
                <label className="sr-only" htmlFor={`charge-task-${index}`}>Task</label>
                <select id={`charge-task-${index}`} value={row.taskOption}
                  onChange={(e) => set('taskCharges', form.taskCharges.map((item, i) => i === index
                    ? { ...item, taskOption: e.target.value, customTaskName: '' }
                    : item))}
                  className="input-field">
                  <option value="">Choose a task</option>
                  {TASK_OPTIONS.map((task) => <option key={task} value={task}>{task}</option>)}
                </select>
                {row.taskOption === 'Other' && (
                  <input value={row.customTaskName} maxLength={60}
                    onChange={(e) => set('taskCharges', form.taskCharges.map((item, i) => i === index
                      ? { ...item, customTaskName: e.target.value }
                      : item))}
                    className="input-field" placeholder="Custom task name" aria-label="Custom task name" />
                )}
              </div>
              <div>
                <label className="sr-only" htmlFor={`charge-min-${index}`}>Minimum charge in rupees</label>
                <input id={`charge-min-${index}`} type="number" min="0" step="0.01" value={row.minCharge}
                  onChange={(e) => set('taskCharges', form.taskCharges.map((item, i) => i === index
                    ? { ...item, minCharge: e.target.value }
                    : item))}
                  className="input-field" placeholder="Min (Rs)" />
              </div>
              <div>
                <label className="sr-only" htmlFor={`charge-max-${index}`}>Maximum charge in rupees</label>
                <input id={`charge-max-${index}`} type="number" min="0" step="0.01" value={row.maxCharge}
                  onChange={(e) => set('taskCharges', form.taskCharges.map((item, i) => i === index
                    ? { ...item, maxCharge: e.target.value }
                    : item))}
                  className="input-field" placeholder="Max (Rs)" />
              </div>
              <div>
                <label className="sr-only" htmlFor={`charge-unit-${index}`}>Charge unit</label>
                <select id={`charge-unit-${index}`} value={row.unit}
                  onChange={(e) => set('taskCharges', form.taskCharges.map((item, i) => i === index
                    ? { ...item, unit: e.target.value }
                    : item))}
                  className="input-field">
                  {CHARGE_UNITS.map((unit) => <option key={unit} value={unit}>{unit}</option>)}
                </select>
              </div>
              <button type="button" onClick={() => set('taskCharges', form.taskCharges.filter((_, i) => i !== index))}
                className="self-start rounded-lg p-2 text-red-500 hover:bg-red-50" aria-label="Remove task charge">
                <X size={17} />
              </button>
            </div>
          ))}
          <button type="button"
            onClick={() => set('taskCharges', [...form.taskCharges, { taskOption: '', customTaskName: '', minCharge: '', maxCharge: '', currency: 'INR', unit: 'per task' }])}
            disabled={form.taskCharges.length >= 20}
            className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline disabled:cursor-not-allowed disabled:opacity-50">
            <Plus size={16} /> Add another task
          </button>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Profile Visibility</label>
          <div className="flex gap-4">
            {['public', 'private'].map((v) => (
              <label key={v} className="flex items-center gap-2 cursor-pointer">
                <input type="radio" name="profileVisibility" value={v} checked={form.profileVisibility === v}
                  onChange={() => set('profileVisibility', v)} className="accent-primary" />
                <span className="text-sm capitalize text-gray-700 dark:text-gray-300">{v}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Open Network Toggles */}
        <div className="space-y-3 pt-2 border-t border-gray-100 dark:border-gray-700">
          <p className="text-sm font-semibold text-gray-700 dark:text-gray-200">Open Network Status</p>

          <label className="flex items-center justify-between cursor-pointer rounded-xl border border-gray-200 dark:border-gray-600 px-4 py-3 hover:border-primary transition-colors bg-gray-50 dark:bg-gray-800/50">
            <div className="flex items-center gap-3">
              <span className="text-xl">🟢</span>
              <div>
                <p className="text-sm font-medium text-gray-800 dark:text-gray-100">Open to Work</p>
                <p className="text-xs text-gray-400 dark:text-gray-500">Let others know you're looking for collaboration or opportunities</p>
              </div>
            </div>
            <input type="checkbox" checked={form.openToWork} onChange={(e) => set('openToWork', e.target.checked)}
              className="w-5 h-5 accent-primary cursor-pointer" />
          </label>

          <label className="flex items-center justify-between cursor-pointer rounded-xl border border-gray-200 dark:border-gray-600 px-4 py-3 hover:border-primary transition-colors bg-gray-50 dark:bg-gray-800/50">
            <div className="flex items-center gap-3">
              <span className="text-xl">🔵</span>
              <div>
                <p className="text-sm font-medium text-gray-800 dark:text-gray-100">Hiring / Looking for Collaborators</p>
                <p className="text-xs text-gray-400 dark:text-gray-500">Signal that you have open spots on your project or team</p>
              </div>
            </div>
            <input type="checkbox" checked={form.hiring} onChange={(e) => set('hiring', e.target.checked)}
              className="w-5 h-5 accent-primary cursor-pointer" />
          </label>
        </div>

        <Button type="submit" loading={saving}>Save Changes</Button>
      </form>

      <section className="card space-y-5 p-6">
        <div>
          <h2 className="font-semibold text-gray-700 dark:text-gray-200">My Work Samples</h2>
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            Share up to 10 videos, scripts, images, audio samples, or links. Public samples appear on your profile.
          </p>
        </div>

        {samplesLoading ? (
          <p className="text-sm text-gray-400">Loading work samples...</p>
        ) : (
          <WorkSamplesGallery samples={samples} onEdit={startSampleEdit} onDelete={handleSampleDelete} />
        )}

        {editingSample && (
          <form onSubmit={handleSampleEdit} className="space-y-3 rounded-xl border border-primary/30 p-4">
            <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-200">Edit {editingSample.title}</h3>
            <label className="block text-xs text-gray-600 dark:text-gray-300">
              Title
              <input value={sampleEditForm.title} maxLength={100} required onChange={(event) => setSampleEditForm((current) => ({ ...current, title: event.target.value }))} className="input-field mt-1" />
            </label>
            <label className="block text-xs text-gray-600 dark:text-gray-300">
              Description
              <textarea value={sampleEditForm.description} maxLength={1000} rows={2} onChange={(event) => setSampleEditForm((current) => ({ ...current, description: event.target.value }))} className="input-field mt-1 resize-none" />
            </label>
            <label className="block text-xs text-gray-600 dark:text-gray-300">
              Work type
              <input value={sampleEditForm.taskType} maxLength={60} required onChange={(event) => setSampleEditForm((current) => ({ ...current, taskType: event.target.value }))} className="input-field mt-1" />
            </label>
            <label className="block text-xs text-gray-600 dark:text-gray-300">
              Tools used
              <input value={sampleEditForm.toolsUsed} maxLength={200} onChange={(event) => setSampleEditForm((current) => ({ ...current, toolsUsed: event.target.value }))} className="input-field mt-1" />
            </label>
            <div className="flex gap-2">
              <Button type="submit" loading={sampleEditSaving} disabled={sampleEditSaving}>Save sample</Button>
              <Button type="button" variant="outline" disabled={sampleEditSaving} onClick={() => setEditingSample(null)}>Cancel</Button>
            </div>
          </form>
        )}

        <div className="border-t border-gray-100 pt-4">
          <h3 className="mb-3 text-sm font-semibold text-gray-700 dark:text-gray-200">Add a work sample</h3>
          {samples.length >= 10 && <p className="mb-3 text-xs text-gray-500">You have reached the 10-sample limit.</p>}
          <MultiTypeUploader
            onSubmit={handleSampleUpload}
            initialWorkType={user?.skills?.find((skill) => TASK_OPTIONS.includes(skill)) || 'Other'}
            showToolsUsed
            showPublic
            disabled={samples.length >= 10}
          />
        </div>
      </section>

      <section className="card p-6 space-y-4">
        <div>
          <h2 className="font-semibold text-gray-700 dark:text-gray-200">AI profile enhancement</h2>
          <p className="mt-1 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
            Built-in smart suggestions use only your profile, portfolio text, and verified activity. No external API or key is needed. Your email, password, private project content, chat, tasks, and work costs are never sent.
          </p>
        </div>
        {aiSettingsMessage && <p role="status" className="text-sm text-green-600">{aiSettingsMessage}</p>}
        {aiSettingsError && <p role="alert" className="text-sm text-red-500">{aiSettingsError}</p>}
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            { value: 'suggest', label: 'Suggest', description: 'Review and choose what to apply (default).' },
            { value: 'auto_apply', label: 'Auto-apply', description: 'Apply safe improvements to thin fields. Undo is always available.' },
            { value: 'off', label: 'Off', description: 'Do not prepare profile enhancements.' },
          ].map((option) => (
            <label key={option.value}
              className={`cursor-pointer rounded-xl border p-4 transition-colors focus-within:ring-2 focus-within:ring-primary ${aiMode === option.value ? 'border-primary bg-indigo-50/60 dark:bg-indigo-900/20' : 'border-gray-200 dark:border-gray-600'}`}>
              <span className="flex items-center gap-2 text-sm font-semibold text-gray-800 dark:text-gray-100">
                <input type="radio" name="aiEnhanceMode" value={option.value} checked={aiMode === option.value}
                  disabled={aiSettingsSaving} onChange={() => handleAiModeChange(option.value)} className="accent-primary" />
                {option.label}
              </span>
              <span className="mt-2 block text-xs text-gray-500 dark:text-gray-400">{option.description}</span>
            </label>
          ))}
        </div>
      </section>
      <p className="text-xs leading-relaxed text-gray-500 dark:text-gray-400">
        Login activity is recorded for security and account management. Event retention is configurable by the service operator.
      </p>

      {/* Resume Upload */}
      <div className="card p-6 space-y-4">
        <h2 className="font-semibold text-gray-700 dark:text-gray-200">Resume</h2>
        {resumeMsg && (
          <p className={`text-sm rounded-lg px-4 py-2 ${resumeMsg.includes('success') || resumeMsg.includes('deleted') ? 'bg-green-50 text-green-600 dark:bg-green-900/20' : 'bg-red-50 text-red-600 dark:bg-red-900/20'}`}>
            {resumeMsg}
          </p>
        )}

        {user?.resumeUrl ? (
          <div className="flex items-center gap-3 rounded-xl border border-gray-200 dark:border-gray-600 p-4 bg-gray-50 dark:bg-gray-800/50">
            <FileText size={24} className="text-primary shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-800 dark:text-gray-100 truncate">{user.resumeOriginalName || 'Resume'}</p>
              <p className="text-xs text-gray-400 dark:text-gray-500">Uploaded resume</p>
            </div>
            <div className="flex gap-2">
              <button onClick={viewResume}
                className="flex items-center gap-1 text-xs text-primary hover:underline">
                <Eye size={14} /> View
              </button>
              <button onClick={downloadResume}
                className="flex items-center gap-1 text-xs text-primary hover:underline">
                <Download size={14} /> Download
              </button>
              <button onClick={handleResumeDelete} className="flex items-center gap-1 text-xs text-red-500 hover:underline">
                <Trash2 size={14} /> Delete
              </button>
            </div>
          </div>
        ) : (
          <p className="text-sm text-gray-400 dark:text-gray-500">No resume uploaded yet.</p>
        )}

        <input ref={fileInputRef} type="file" accept=".pdf,.doc,.docx" className="hidden" onChange={handleResumeUpload} />
        <Button
          type="button"
          variant="outline"
          loading={resumeUploading}
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload size={15} /> {user?.resumeUrl ? 'Replace Resume' : 'Upload Resume'}
        </Button>
        <p className="text-xs text-gray-400 dark:text-gray-500">Accepted: PDF, DOC, DOCX · Max 5 MB</p>
      </div>
    </div>
  )
}
