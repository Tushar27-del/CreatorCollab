import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Users, CheckSquare, MessageCircle, Star, Info, Send, Database, RefreshCw, Video, Trash2, Wallet, ExternalLink, FileText, Check, X, Pencil } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useFetch } from '../hooks/useFetch'
import { Avatar, Badge, Card, Skeleton } from '../components/ui/index.jsx'
import Button from '../components/ui/Button'
import RecommendationCard from '../components/ui/RecommendationCard'
import { statusLabel, priorityLabel } from '../utils/helpers'
import api, { deleteVideo } from '../services/api'
import { createAuthenticatedSocket } from '../services/socket'
import { useToast } from '../context/ToastContext'
import MultiTypeUploader from '../components/ui/MultiTypeUploader'

const TABS = [
  { id: 'overview', label: 'Overview', icon: Info },
  { id: 'tasks',    label: 'Tasks',    icon: CheckSquare },
  { id: 'members',  label: 'Members',  icon: Users },
  { id: 'budget',   label: 'Budget',   icon: Wallet },
  { id: 'chat',     label: 'Chat',     icon: MessageCircle },
  { id: 'feedback', label: 'Feedback', icon: Star },
  { id: 'records',  label: 'Records',  icon: Database },
  { id: 'videos',   label: 'Final Work', icon: Video },
]

const statusColor = { open: 'success', in_progress: 'warning', completed: 'primary', archived: 'default' }

export default function ProjectDetailPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const { addToast } = useToast()
  const [tab, setTab] = useState('overview')
  const { data, loading, error } = useFetch(`/projects/${id}`)
  const project = data?.project

  const isOwner = project && user && (
    String(project.owner?._id ?? project.owner) === String(user._id)
    || project.members?.some((member) => member.role === 'owner'
      && String(member.user?._id ?? member.user) === String(user._id))
  )
  const isMember = project && user && (isOwner || project.members?.some((m) => m.user?._id?.toString() === user._id?.toString()))

  if (loading) return <div className="space-y-4"><Skeleton className="h-32 w-full" /><Skeleton className="h-64 w-full" /></div>
  if (error) return <div className="text-center py-20 text-red-500">{error}</div>
  if (!project) return null

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      {/* Header */}
      <div className="bg-white rounded-card shadow-card p-6">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-bold text-gray-800">{project.title}</h1>
            <p className="text-sm text-gray-500 mt-1">{project.description}</p>
            <div className="flex flex-wrap gap-2 mt-3">
              {project.requiredSkills?.map((s) => <Badge key={s} color="primary">{s}</Badge>)}
            </div>
          </div>
          <div className="flex flex-col items-end gap-2">
            <Badge color={statusColor[project.status]} className="capitalize">{project.status?.replace('_', ' ')}</Badge>
            {isOwner && (
              <div className="flex gap-2">
                <Button variant="outline" className="text-xs" onClick={() => navigate(`/projects/${id}/edit`)}>
                  <Pencil size={14} /> Edit Project
                </Button>
                <Button variant="outline" className="text-xs text-red-600"
                  onClick={async () => {
                    if (!window.confirm('Delete this project? This cannot be undone.')) return
                    try {
                      await api.delete(`/projects/${id}`)
                      addToast('Project deleted.')
                      navigate('/projects')
                    } catch (err) {
                      addToast(err.response?.data?.message || 'Failed to delete project.', 'error')
                    }
                  }}>
                  <Trash2 size={14} /> Delete
                </Button>
              </div>
            )}
            {!isMember && project.status === 'open' && (
              <JoinButton projectId={id} />
            )}
            {isOwner && project.status !== 'completed' && (
              <Button variant="outline" className="text-xs"
                onClick={() => api.patch(`/projects/${id}`, { status: 'completed' }).then(() => window.location.reload())}>
                Mark as Completed
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-white rounded-card shadow-card p-1.5 overflow-x-auto">
        {TABS.filter(({ id: tid }) => (tid !== 'budget' || isMember) && (tid !== 'videos' || isMember)).map(({ id: tid, label, icon: Icon }) => (
          <button key={tid} onClick={() => setTab(tid)}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary
              ${tab === tid ? 'bg-primary text-white' : 'text-gray-500 hover:bg-gray-100'}`}>
            <Icon size={15} />{label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="bg-white rounded-card shadow-card p-6">
        {tab === 'overview' && <OverviewTab project={project} />}
        {tab === 'tasks'    && <TasksTab projectId={id} isMember={isMember} isOwner={isOwner} userId={user?._id} members={project.members || []} />}
        {tab === 'members'  && <MembersTab project={project} isOwner={isOwner} />}
        {tab === 'budget'   && <BudgetTab projectId={id} isOwner={isOwner} members={project.members || []} userId={user?._id} projectOwnerId={project.owner?._id} projectStatus={project.status} />}
        {tab === 'chat'     && <ChatTab projectId={id} isMember={isMember} user={user} />}
        {tab === 'feedback' && <FeedbackTab projectId={id} project={project} user={user} isMember={isMember} />}
        {tab === 'records'  && <RecordsTab projectId={id} project={project} isOwner={isOwner} />}
        {tab === 'videos'   && <DeliverablesTab projectId={id} project={project} isMember={isMember} isOwner={isOwner} />}
      </div>
    </div>
  )
}

const budgetStatus = {
  agreed: { label: 'Agreed', color: 'success' },
  proposed: { label: 'Offer in range', color: 'primary' },
  outside_range: { label: 'Outside range', color: 'warning' },
  open: { label: 'Waiting for offer', color: 'default' },
  declined: { label: 'Declined', color: 'danger' },
}

function formatPrice(price) {
  return `₹${Number(price || 0).toLocaleString('en-IN')}`
}

const MAX_WORK_PRICE = 100000000

function BudgetTab({ projectId, isOwner, members, userId, projectOwnerId, projectStatus }) {
  const { data, loading, error, refetch } = useFetch(`/projects/${projectId}/budget`)
  const [savingMemberId, setSavingMemberId] = useState('')
  const [offerPrice, setOfferPrice] = useState('')
  const [formError, setFormError] = useState('')
  const [saveError, setSaveError] = useState('')
  const { addToast } = useToast()
  const agreements = data?.agreements || []
  const totals = data?.totals || {}
  const isLockedProject = ['archived', 'completed'].includes(projectStatus)
  const projectMembers = members.filter(({ user: member }) => (
    member
    && String(member._id) !== String(projectOwnerId)
    && (!isOwner || String(member._id) !== String(userId))
  ))
  const memberAgreement = agreements.find((agreement) => (
    String(agreement.member?._id || agreement.member) === String(userId)
  ))
  const metricCards = isOwner ? [
    { label: 'Agreed total', value: formatPrice(totals.agreedTotal) },
    { label: 'Planned range', value: `${formatPrice(totals.plannedMin)} – ${formatPrice(totals.plannedMax)}` },
    { label: 'Offers to review', value: totals.offersToReview || 0 },
  ] : [
    { label: 'Project agreed total', value: formatPrice(totals.agreedTotal) },
  ]

  const saveRange = async (memberId, event) => {
    const form = new FormData(event.currentTarget)
    const role = form.get('role')?.trim()
    const minPrice = Number(form.get('minPrice'))
    const maxPrice = Number(form.get('maxPrice'))
    if (!role || !Number.isFinite(minPrice) || !Number.isFinite(maxPrice)
      || minPrice <= 0 || maxPrice < minPrice
      || minPrice > MAX_WORK_PRICE || maxPrice > MAX_WORK_PRICE) {
      setFormError(`Enter a role and prices from ₹1 to ₹${MAX_WORK_PRICE.toLocaleString('en-IN')}, with the minimum less than or equal to the maximum.`)
      return
    }

    setSavingMemberId(memberId)
    setFormError('')
    setSaveError('')
    try {
      await api.put(`/projects/${projectId}/budget/${memberId}/range`, { role, minPrice, maxPrice })
      await refetch()
      addToast('Work price range saved.')
    } catch (err) {
      setSaveError(err.response?.data?.message || 'Could not save this range. Please try again.')
    } finally {
      setSavingMemberId('')
    }
  }

  const sendOffer = async (memberId) => {
    setSavingMemberId(memberId)
    setFormError('')
    setSaveError('')
    try {
      await api.post(`/projects/${projectId}/budget/${memberId}/offer`, { offerPrice: Number(offerPrice) })
      setOfferPrice('')
      await refetch()
      addToast('Your work price offer was sent.')
    } catch (err) {
      setSaveError(err.response?.data?.message || 'Could not send your offer. Please try again.')
    } finally {
      setSavingMemberId('')
    }
  }

  const decideOffer = async (memberId, decision) => {
    setSavingMemberId(memberId)
    setSaveError('')
    try {
      await api.patch(`/projects/${projectId}/budget/${memberId}/decision`, { decision })
      await refetch()
      addToast(decision === 'agree' ? 'Work price agreed.' : 'Offer declined.')
    } catch (err) {
      setSaveError(err.response?.data?.message || 'Could not save your decision. Please try again.')
    } finally {
      setSavingMemberId('')
    }
  }

  if (loading) {
    return <div className="space-y-3"><Skeleton className="h-24 w-full" /><Skeleton className="h-40 w-full" /><Skeleton className="h-40 w-full" /></div>
  }

  if (error) {
    return (
      <div role="alert" className="rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-600">
        <p>{error}</p>
        <Button variant="outline" className="mt-3" onClick={refetch}>Retry</Button>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className={`grid gap-3 ${isOwner ? 'sm:grid-cols-3' : 'sm:grid-cols-1'}`}>
        {metricCards.map(({ label, value }) => (
          <Card key={label} className="p-4">
            <p className="text-xs font-medium text-gray-500">{label}</p>
            <p className="mt-2 text-xl font-bold text-gray-800">{value}</p>
          </Card>
        ))}
      </div>

      {saveError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-600">{saveError}</p>}
      {formError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-600">{formError}</p>}

      {isOwner ? (
        projectMembers.length === 0 ? (
          <p className="py-8 text-center text-sm text-gray-400">No members added yet</p>
        ) : (
          <div className="space-y-3">
            {projectMembers.map(({ user: member }) => {
              const agreement = agreements.find((item) => String(item.member?._id || item.member) === String(member._id))
              const status = agreement?.status || 'open'
              const pill = budgetStatus[status]
              const locked = isLockedProject || status === 'agreed'
              return (
                <Card key={member._id} className="p-4">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar src={member.avatarUrl} name={member.displayName} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-gray-800">{member.displayName}</p>
                        <p className="text-xs text-gray-500">{agreement?.role || 'Role not set'}</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge color={pill.color}>{pill.label}</Badge>
                      {agreement?.offerPrice != null && <span className="text-sm font-semibold text-gray-700">Offer: {formatPrice(agreement.offerPrice)}</span>}
                    </div>
                  </div>
                  <form className="mt-4 grid gap-3 sm:grid-cols-[minmax(120px,1fr)_minmax(110px,1fr)_minmax(110px,1fr)_auto] sm:items-end"
                    onSubmit={(event) => { event.preventDefault(); saveRange(member._id, event) }}>
                    <label className="block text-xs font-medium text-gray-600">
                      Role
                      <input name="role" required maxLength={100} defaultValue={agreement?.role || ''}
                        disabled={locked || Boolean(savingMemberId)}
                        className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:bg-gray-50" />
                    </label>
                    <label className="block text-xs font-medium text-gray-600">
                      Minimum price (₹)
                      <input name="minPrice" type="number" min="1" max={MAX_WORK_PRICE} step="1" required defaultValue={agreement?.minPrice ?? ''}
                        disabled={locked || Boolean(savingMemberId)}
                        className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:bg-gray-50" />
                    </label>
                    <label className="block text-xs font-medium text-gray-600">
                      Maximum price (₹)
                      <input name="maxPrice" type="number" min="1" max={MAX_WORK_PRICE} step="1" required defaultValue={agreement?.maxPrice ?? ''}
                        disabled={locked || Boolean(savingMemberId)}
                        className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:bg-gray-50" />
                    </label>
                    {!locked && <Button type="submit" loading={savingMemberId === member._id}
                      disabled={Boolean(savingMemberId && savingMemberId !== member._id)}>Save range</Button>}
                  </form>
                  {agreement && ['proposed', 'outside_range'].includes(status) && (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-3">
                      <p className="text-sm text-gray-600">Offer from {member.displayName}: <strong className="text-gray-800">{formatPrice(agreement.offerPrice)}</strong></p>
                      {!isLockedProject && (
                        <div className="flex gap-2">
                          <Button loading={savingMemberId === member._id} disabled={Boolean(savingMemberId && savingMemberId !== member._id)}
                            onClick={() => decideOffer(member._id, 'agree')}>Agree</Button>
                          <Button variant="outline" disabled={Boolean(savingMemberId)}
                            onClick={() => decideOffer(member._id, 'decline')}>Decline</Button>
                        </div>
                      )}
                    </div>
                  )}
                  {agreement?.agreedPrice != null && <p className="mt-3 border-t border-gray-100 pt-3 text-sm font-medium text-green-700">Agreed price: {formatPrice(agreement.agreedPrice)}</p>}
                </Card>
              )
            })}
          </div>
        )
      ) : (
        memberAgreement ? (
          <Card className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-gray-800">{memberAgreement.role}</p>
                <p className="mt-1 text-sm text-gray-600">Agreed range: {formatPrice(memberAgreement.minPrice)} – {formatPrice(memberAgreement.maxPrice)}</p>
              </div>
              <Badge color={budgetStatus[memberAgreement.status]?.color}>{budgetStatus[memberAgreement.status]?.label}</Badge>
            </div>
            {memberAgreement.agreedPrice != null ? (
              <p className="mt-4 border-t border-gray-100 pt-3 text-sm font-semibold text-green-700">Agreed price: {formatPrice(memberAgreement.agreedPrice)}</p>
            ) : ['proposed', 'outside_range'].includes(memberAgreement.status) ? (
              <p className="mt-4 border-t border-gray-100 pt-3 text-sm text-gray-600">Your offer of {formatPrice(memberAgreement.offerPrice)} is awaiting the owner’s decision.</p>
            ) : !isLockedProject ? (
              <form className="mt-4 flex flex-col gap-3 border-t border-gray-100 pt-3 sm:flex-row sm:items-end"
                onSubmit={(event) => { event.preventDefault(); sendOffer(memberAgreement.member?._id || userId) }}>
                <label className="block flex-1 text-xs font-medium text-gray-600">
                  Your work price offer (₹)
                  <input aria-label="Your work price offer in Indian rupees" type="number" min="1" max={MAX_WORK_PRICE} step="1" required value={offerPrice}
                    onChange={(event) => setOfferPrice(event.target.value)}
                    disabled={Boolean(savingMemberId)}
                    className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
                </label>
                <Button type="submit" loading={Boolean(savingMemberId)}>Send offer</Button>
              </form>
            ) : <p className="mt-4 border-t border-gray-100 pt-3 text-sm text-gray-500">The budget is locked because this project is completed or archived.</p>}
          </Card>
        ) : (
          <p className="py-8 text-center text-sm text-gray-400">No work price range has been set for you yet.</p>
        )
      )}

      <p className="rounded-xl bg-gray-50 p-3 text-xs leading-relaxed text-gray-500">
        CreatorCollab only records the agreed cost. It does not collect or transfer money.
      </p>
    </div>
  )
}

function JoinButton({ projectId }) {
  const [status, setStatus] = useState('idle') // idle | loading | sent | error
  const [msg, setMsg] = useState('')

  const handleJoin = async () => {
    setStatus('loading')
    try {
      await api.post(`/projects/${projectId}/requests`, {})
      setStatus('sent')
      setMsg('Request sent!')
    } catch (e) {
      setStatus('error')
      setMsg(e.response?.data?.message || 'Error sending request')
    }
  }

  if (status === 'sent') return <span className="text-xs text-green-600 font-medium">{msg}</span>
  if (status === 'error') return <span className="text-xs text-red-500">{msg}</span>
  return <Button onClick={handleJoin} loading={status === 'loading'}>Request to Join</Button>
}

function OverviewTab({ project }) {
  return (
    <div className="space-y-4">
      {project.goals && (
        <div>
          <h2 className="font-semibold text-gray-700 mb-1">Goals</h2>
          <p className="text-sm text-gray-600">{project.goals}</p>
        </div>
      )}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
        {[
          { label: 'Platform', value: project.customPlatform || project.platform },
          { label: 'Difficulty', value: project.difficultyLevel?.replace('_', ' ') },
          { label: 'Duration', value: project.duration || '—' },
          { label: 'Members', value: `${project.members?.length || 0} / ${project.maxMembers}` },
        ].map(({ label, value }) => (
          <div key={label} className="rounded-xl bg-gray-50 p-3">
            <p className="text-xs text-gray-400">{label}</p>
            <p className="font-semibold text-gray-700 capitalize mt-0.5">{value}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

function TasksTab({ projectId, isMember, isOwner, userId, members }) {
  const { data, loading, refetch } = useFetch(`/tasks/project/${projectId}`)
  const tasks = data?.tasks || []
  const [newTitle, setNewTitle] = useState('')
  const [assigneeId, setAssigneeId] = useState('')
  const [adding, setAdding] = useState(false)
  const [err, setErr] = useState('')
  const [taskError, setTaskError] = useState('')
  const [updatingTaskIds, setUpdatingTaskIds] = useState([])

  const addTask = async () => {
    if (!newTitle.trim()) return
    setAdding(true)
    setErr('')
    try {
      await api.post(`/tasks/project/${projectId}`, {
        title: newTitle.trim(),
        assignee: assigneeId || null,
      })
      setNewTitle('')
      setAssigneeId('')
      refetch()
      window.dispatchEvent(new Event('tasks:updated'))
    } catch (e) {
      setErr(e.response?.data?.message || 'Failed to add task')
    } finally { setAdding(false) }
  }

  const updateTask = async (taskId, changes) => {
    setTaskError('')
    setUpdatingTaskIds((ids) => [...ids, taskId])
    try {
      await api.patch(`/tasks/${taskId}`, changes)
      refetch()
      window.dispatchEvent(new Event('tasks:updated'))
    } catch (e) {
      setTaskError(e.response?.data?.message || 'Could not update task. Please try again.')
    } finally {
      setUpdatingTaskIds((ids) => ids.filter((id) => id !== taskId))
    }
  }

  const deleteTask = async (taskId) => {
    if (!confirm('Delete this task?')) return
    try {
      await api.delete(`/tasks/${taskId}`)
      refetch()
    } catch { /* silent */ }
  }

  if (loading) return <Skeleton className="h-40 w-full" />

  return (
    <div className="space-y-4">
      {isMember && (
        <div className="space-y-1">
          <div className="flex gap-2">
            <input value={newTitle} onChange={(e) => setNewTitle(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addTask()}
              placeholder="New task title..."
              className="flex-1 rounded-xl border border-gray-200 px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
            {isOwner && (
              <select value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}
                aria-label="Assign task to a project member"
                className="max-w-44 rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40">
                <option value="">Unassigned</option>
                {members.map(({ user: member }) => member && (
                  <option key={member._id} value={member._id}>
                    {member._id === userId ? `${member.displayName} (you)` : member.displayName}
                  </option>
                ))}
              </select>
            )}
            <Button onClick={addTask} loading={adding}>Add</Button>
          </div>
          {err && <p className="text-xs text-red-500">{err}</p>}
        </div>
      )}
      {taskError && <p role="alert" className="text-xs text-red-500">{taskError}</p>}
      {tasks.length === 0 ? (
        <p className="text-center text-gray-400 py-8">No tasks yet</p>
      ) : (
        <ul className="divide-y divide-gray-100">
          {tasks.map((t) => (
            <li key={t._id} className="flex items-center justify-between py-3 gap-3">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-800">{t.title}</p>
                <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                  {t.assignee && <p className="text-xs text-gray-400">@{t.assignee.username}</p>}
                  {t.dueDate && <p className="text-xs text-gray-400">Due {new Date(t.dueDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</p>}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Badge color={{ low: 'success', medium: 'warning', high: 'danger' }[t.priority]}>{priorityLabel[t.priority]}</Badge>
                {isMember ? (
                  <select value={t.status} onChange={(e) => updateTask(t._id, { status: e.target.value })}
                    disabled={updatingTaskIds.includes(t._id)}
                    className="rounded-lg border border-gray-200 px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-primary/40">
                    {Object.entries(statusLabel).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                ) : (
                  <Badge color="default">{statusLabel[t.status]}</Badge>
                )}
                {isOwner && (
                  <select value={t.assignee?._id || ''} onChange={(e) => updateTask(t._id, { assignee: e.target.value || null })}
                    disabled={updatingTaskIds.includes(t._id)}
                    aria-label={`Assign ${t.title}`}
                    className="max-w-40 rounded-lg border border-gray-200 px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-primary/40">
                    <option value="">Unassigned</option>
                    {members.map(({ user: member }) => member && (
                      <option key={member._id} value={member._id}>{member.displayName}</option>
                    ))}
                  </select>
                )}
                {isOwner && (
                  <button onClick={() => deleteTask(t._id)}
                    className="text-gray-300 hover:text-red-500 transition-colors focus-visible:outline-none"
                    aria-label="Delete task">
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function MembersTab({ project, isOwner }) {
  const { data, refetch } = useFetch(`/projects/${project._id}/requests`)
  const requests = data?.requests || []
  const [recs, setRecs] = useState([])
  const [recsLoading, setRecsLoading] = useState(false)
  const [inviting, setInviting] = useState(null)
  const [inviteError, setInviteError] = useState('')
  const { addToast } = useToast()

  useEffect(() => {
    if (!isOwner) return
    const socket = createAuthenticatedSocket()
    socket.on('project:request:new', ({ projectId }) => {
      if (String(projectId) === String(project._id)) refetch()
    })
    socket.connect()
    return () => socket.disconnect()
  }, [isOwner, project._id, refetch])

  const loadRecs = async () => {
    if (!isOwner || project.status === 'completed') return
    setRecsLoading(true)
    try {
      const res = await api.get(`/recommendations/project/${project._id}?limit=6`)
      setRecs(res.data.recommendations || [])
    } catch { setRecs([]) }
    finally { setRecsLoading(false) }
  }

  useEffect(() => { loadRecs() }, [project._id]) // eslint-disable-line

  const handleRequest = async (reqId, status) => {
    await api.patch(`/requests/${reqId}`, { status })
    refetch()
  }

  const handleInvite = async (rec) => {
    setInviting(rec._id)
    setInviteError('')
    try {
      await api.post(`/projects/${project._id}/requests`, {
        recipientId: rec._id,
        message: 'Invitation from project owner',
      })
      addToast(`Invitation sent to ${rec.displayName}.`)
    } catch (error) {
      setInviteError(error.response?.data?.message || 'Could not send this invitation.')
    }
    finally { setInviting(null) }
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-semibold text-gray-700 mb-3">Members ({project.members?.length})</h2>
        <ul className="space-y-2">
          {project.members?.map((m) => (
            <li key={m.user?._id} className="flex items-center gap-3">
              <Avatar src={m.user?.avatarUrl} name={m.user?.displayName} size="sm" />
              <div>
                <p className="text-sm font-medium">{m.user?.displayName}</p>
                <p className="text-xs text-gray-400">@{m.user?.username}</p>
              </div>
              <Badge color="default" className="ml-auto capitalize">{m.role}</Badge>
            </li>
          ))}
        </ul>
      </div>

      {isOwner && requests.filter((r) => r.status === 'pending').length > 0 && (
        <div>
          <h2 className="font-semibold text-gray-700 mb-3">Pending Requests</h2>
          <ul className="space-y-2">
            {requests.filter((r) => r.status === 'pending').map((r) => (
              <li key={r._id} className="flex items-center gap-3 rounded-xl bg-gray-50 p-3">
                <Avatar src={r.sender?.avatarUrl} name={r.sender?.displayName} size="sm" />
                <p className="text-sm flex-1">{r.sender?.displayName}</p>
                <Button variant="outline" className="text-xs py-1 px-3" onClick={() => handleRequest(r._id, 'rejected')}>Reject</Button>
                <Button className="text-xs py-1 px-3" onClick={() => handleRequest(r._id, 'accepted')}>Accept</Button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {isOwner && project.status !== 'completed' && (
        <div>
          {inviteError && <p role="alert" className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-600">{inviteError}</p>}
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold text-gray-700">Recommended Collaborators</h2>
            <button onClick={loadRecs} className="flex items-center gap-1 text-xs text-primary hover:underline focus-visible:outline-none">
              <RefreshCw size={12} /> Refresh
            </button>
          </div>
          {recsLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[1,2].map((i) => <Skeleton key={i} className="h-40 w-full" />)}
            </div>
          ) : recs.length === 0 ? (
            <p className="text-sm text-gray-400">No recommendations available. Add required skills to your project to get better matches.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {recs.map((rec) => (
                <RecommendationCard key={rec._id} rec={rec} onInvite={handleInvite} inviting={inviting} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function ChatTab({ projectId, isMember, user }) {
  const { data, loading } = useFetch(`/projects/${projectId}/messages`)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [connectionStatus, setConnectionStatus] = useState('connecting')
  const [chatError, setChatError] = useState('')
  const [sending, setSending] = useState(false)
  const bottomRef = useRef(null)
  const socketRef = useRef(null)

  useEffect(() => {
    if (!data?.messages) return
    setMessages((current) => {
      const merged = new Map(current.map((message) => [message._id, message]))
      data.messages.forEach((message) => merged.set(message._id, message))
      return [...merged.values()].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
    })
  }, [data])
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages])

  useEffect(() => {
    if (!isMember) return undefined

    const socket = createAuthenticatedSocket()
    socketRef.current = socket

    const addMessage = (message) => {
      setMessages((current) => {
        if (current.some((existing) => existing._id === message._id)) return current
        return [...current, message].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
      })
    }

    socket.on('connect', () => {
      setConnectionStatus('connecting')
      socket.emit('project:join', { projectId })
    })
    socket.on('project:joined', ({ projectId: joinedProjectId }) => {
      if (joinedProjectId === projectId) {
        setConnectionStatus('connected')
        setChatError('')
      }
    })
    socket.on('message:new', (message) => {
      if (String(message.project) === projectId) addMessage(message)
    })
    socket.on('message:error', ({ message }) => setChatError(message))
    socket.on('connect_error', () => {
      setConnectionStatus('disconnected')
      setChatError('Chat connection failed. Please try again.')
    })
    socket.on('disconnect', () => {
      setConnectionStatus('disconnected')
    })

    socket.connect()
    return () => {
      socket.disconnect()
      socketRef.current = null
    }
  }, [isMember, projectId])

  const send = () => {
    const content = input.trim()
    const socket = socketRef.current
    if (!content || !isMember || !socket?.connected || connectionStatus !== 'connected' || sending) return

    setSending(true)
    setChatError('')
    socket.emit('message:send', { projectId, content }, (result) => {
      setSending(false)
      if (!result?.ok) {
        setChatError(result?.message || 'Message could not be sent. Please try again.')
        return
      }
      setInput((current) => current === content ? '' : current)
    })
  }

  if (!isMember) return <p className="text-center text-gray-400 py-8">Join the project to access chat</p>
  if (loading) return <Skeleton className="h-40 w-full" />

  return (
    <div className="flex flex-col h-[400px]">
      <p className={`mb-2 text-xs ${connectionStatus === 'connected' ? 'text-emerald-600' : 'text-amber-600'}`}>
        {connectionStatus === 'connected'
          ? 'Live chat connected'
          : connectionStatus === 'disconnected'
            ? 'Live chat disconnected — reconnecting…'
            : 'Connecting to live chat…'}
      </p>
      {chatError && <p role="alert" className="mb-2 text-xs text-red-500">{chatError}</p>}
      <div className="flex-1 overflow-y-auto space-y-3 pr-1">
        {messages.length === 0 && <p className="text-center text-gray-400 py-8">No messages yet. Say hello! 👋</p>}
        {messages.map((m) => {
          const mine = m.sender?._id === user?._id || m.sender === user?._id
          return (
            <div key={m._id} className={`flex gap-2 ${mine ? 'flex-row-reverse' : ''}`}>
              <Avatar src={m.sender?.avatarUrl} name={m.sender?.displayName || 'U'} size="sm" className="shrink-0" />
              <div className={`max-w-[70%] rounded-2xl px-4 py-2 text-sm ${mine ? 'bg-primary text-white rounded-tr-sm' : 'bg-gray-100 text-gray-800 rounded-tl-sm'}`}>
                {m.content}
              </div>
            </div>
          )
        })}
        <div ref={bottomRef} />
      </div>
      <div className="flex gap-2 mt-3 pt-3 border-t border-gray-100">
        <input value={input} onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && send()}
          disabled={connectionStatus !== 'connected'}
          placeholder="Type a message..."
          className="flex-1 rounded-xl border border-gray-200 px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
          aria-label="Message input" />
        <Button onClick={send} loading={sending} disabled={connectionStatus !== 'connected' || !input.trim()} aria-label="Send message"><Send size={16} /></Button>
       </div>
    </div>
  )
}

function RecordsTab({ projectId, project, isOwner }) {
  const { data, loading } = useFetch(`/tasks/project/${projectId}`)
  const tasks = data?.tasks || []
  const done = tasks.filter((t) => t.status === 'done').length
  const total = tasks.length
  const pct = total > 0 ? Math.round((done / total) * 100) : 0

  return (
    <div className="space-y-5">
      <h2 className="font-semibold text-gray-700">Project Records</h2>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
        {[
          { label: 'Total Tasks', value: total },
          { label: 'Completed', value: done },
          { label: 'Remaining', value: total - done },
          { label: 'Progress', value: `${pct}%` },
        ].map(({ label, value }) => (
          <div key={label} className="rounded-xl bg-gray-50 p-3">
            <p className="text-xs text-gray-400">{label}</p>
            <p className="font-bold text-gray-700 text-lg mt-0.5">{value}</p>
          </div>
        ))}
      </div>

      {total > 0 && (
        <div>
          <div className="flex justify-between text-xs text-gray-500 mb-1">
            <span>Task completion</span>
            <span>{done}/{total}</span>
          </div>
          <div className="h-2 w-full rounded-full bg-gray-100 overflow-hidden">
            <div className="h-full rounded-full bg-primary transition-all duration-700" style={{ width: `${pct}%` }} />
          </div>
        </div>
      )}

      <div className="rounded-xl bg-gray-50 p-4 space-y-1">
        <p className="text-xs font-semibold text-gray-600 mb-2">Project Info</p>
        {[
          { label: 'Status', value: project.status?.replace('_', ' ') },
          { label: 'Platform', value: project.customPlatform || project.platform },
          { label: 'Difficulty', value: project.difficultyLevel?.replace('_', ' ') },
          { label: 'Duration', value: project.duration || '—' },
          { label: 'Max Members', value: project.maxMembers },
          { label: 'Created', value: new Date(project.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) },
        ].map(({ label, value }) => (
          <div key={label} className="flex justify-between text-sm">
            <span className="text-gray-500">{label}</span>
            <span className="font-medium text-gray-700 capitalize">{value}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function FeedbackTab({ projectId, project, user, isMember }) {
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [recipientId, setRecipientId] = useState('')
  const [loading, setLoading] = useState(false)
  const [msg, setMsg] = useState('')

  if (project.status !== 'completed') {
    return <p className="text-center text-gray-400 py-8">Feedback is available after the project is completed</p>
  }
  if (!isMember) return <p className="text-center text-gray-400 py-8">Only project members can leave feedback</p>

  const submit = async () => {
    if (!rating || !recipientId) { setMsg('Select a recipient and rating'); return }
    if (recipientId === user._id) { setMsg('You cannot rate yourself'); return }
    setLoading(true)
    try {
      await api.post(`/projects/${projectId}/feedback`, { rating, comment, recipientId })
      setMsg('Feedback submitted!')
      setRating(0); setComment(''); setRecipientId('')
    } catch (e) {
      setMsg(e.response?.data?.message || 'Failed to submit')
    } finally { setLoading(false) }
  }

  const others = project.members?.filter((m) => m.user?._id !== user?._id) || []

  return (
    <div className="space-y-4 max-w-md">
      <h2 className="font-semibold text-gray-700">Leave Feedback</h2>
      {msg && <p className="text-sm text-primary">{msg}</p>}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Recipient</label>
        <select value={recipientId} onChange={(e) => setRecipientId(e.target.value)}
          className="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40">
          <option value="">Select a member...</option>
          {others.map((m) => <option key={m.user?._id} value={m.user?._id}>{m.user?.displayName}</option>)}
        </select>
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Rating</label>
        <div className="flex gap-2">
          {[1,2,3,4,5].map((n) => (
            <button key={n} type="button" onClick={() => setRating(n)}
              className={`text-2xl transition-transform hover:scale-110 focus-visible:outline-none ${n <= rating ? 'text-yellow-400' : 'text-gray-300'}`}
              aria-label={`${n} star${n > 1 ? 's' : ''}`}>★</button>
          ))}
        </div>
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Comment (optional)</label>
        <textarea rows={3} value={comment} onChange={(e) => setComment(e.target.value)}
          className="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 resize-none"
          placeholder="Share your experience..." />
      </div>
      <Button onClick={submit} loading={loading}>Submit Feedback</Button>
    </div>
  )
}

const deliverableFilterTypes = [
  { id: 'all', label: 'All' },
  { id: 'video', label: 'Video' },
  { id: 'document', label: 'Script' },
  { id: 'image', label: 'Image' },
  { id: 'link', label: 'Link' },
  { id: 'audio', label: 'Audio' },
]

const reviewStatus = {
  submitted: { label: 'Submitted', style: 'bg-blue-100 text-blue-700' },
  approved: { label: 'Approved', style: 'bg-green-100 text-green-700' },
  changes_requested: { label: 'Changes requested', style: 'bg-amber-100 text-amber-700' },
}

function preferredWorkType(project, user) {
  const skills = [...(user?.skills || []), ...(project?.requiredSkills || [])].map((skill) => skill.toLowerCase())
  if (skills.some((skill) => skill.includes('script') || skill.includes('writing'))) return 'Script Writing'
  if (skills.some((skill) => skill.includes('thumbnail') || skill.includes('graphic'))) return 'Thumbnail Design'
  if (skills.some((skill) => skill.includes('ui') || skill.includes('ux'))) return 'UI/UX Design'
  if (skills.some((skill) => skill.includes('voice') || skill.includes('audio'))) return 'Voiceover'
  if (skills.some((skill) => skill.includes('animation'))) return 'Animation'
  return 'Video Editing'
}

function DeliverablesTab({ projectId, project, isMember, isOwner }) {
  const { data, loading, error, refetch } = useFetch(`/projects/${projectId}/deliverables`)
  const { user } = useAuth()
  const { addToast } = useToast()
  const [filter, setFilter] = useState('all')
  const [feedback, setFeedback] = useState({})
  const [previewImage, setPreviewImage] = useState('')
  const previewCloseButton = useRef(null)
  const deliverables = data?.deliverables || []
  const visibleDeliverables = filter === 'all' ? deliverables : deliverables.filter((item) => item.type === filter)

  useEffect(() => {
    const socket = createAuthenticatedSocket()
    socket.on('connect', () => socket.emit('project:join', { projectId }))
    socket.on('deliverable:updated', () => refetch())
    socket.connect()
    return () => socket.disconnect()
  }, [projectId, refetch])

  useEffect(() => {
    if (!previewImage) return undefined
    previewCloseButton.current?.focus()
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setPreviewImage('')
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [previewImage])

  const submit = async ({ type, workType, title, description, files, linkUrl, onProgress }) => {
    const body = new FormData()
    body.append('type', type)
    body.append('workType', workType)
    body.append('title', title)
    body.append('description', description)
    if (type === 'link') body.append('linkUrl', linkUrl)
    files.forEach((file) => body.append('files', file))
    await api.post(`/projects/${projectId}/deliverables?type=${encodeURIComponent(type)}`, body, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (progressEvent) => {
        if (progressEvent.total) onProgress(Math.round((progressEvent.loaded * 100) / progressEvent.total))
      },
    })
    await refetch()
    addToast('Final work submitted.')
  }

  const remove = async (item) => {
    if (!window.confirm(`Delete "${item.title}"?`)) return
    try {
      if (item.legacyVideo) await deleteVideo(item._id)
      else await api.delete(`/projects/${projectId}/deliverables/${item._id}`)
      await refetch()
      addToast('Submission deleted.')
    } catch (err) {
      addToast(err.response?.data?.message || 'Could not delete this submission.', 'error')
    }
  }

  const review = async (item, status) => {
    try {
      await api.patch(`/projects/${projectId}/deliverables/${item._id}`, {
        status,
        ownerFeedback: feedback[item._id] || '',
      })
      await refetch()
      addToast(status === 'approved' ? 'Work approved.' : 'Changes requested.')
    } catch (err) {
      addToast(err.response?.data?.message || 'Could not review this submission.', 'error')
    }
  }

  const replace = async (item, files) => {
    if (!files.length) return
    const body = new FormData()
    body.append('title', item.title)
    body.append('description', item.description || '')
    files.forEach((file) => body.append('files', file))
    try {
      await api.patch(`/projects/${projectId}/deliverables/${item._id}?type=${encodeURIComponent(item.type)}`, body, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      await refetch()
      addToast('Submission replaced.')
    } catch (err) {
      addToast(err.response?.data?.message || 'Could not replace this submission.', 'error')
    }
  }

  const replaceLink = async (item) => {
    const linkUrl = window.prompt('Enter the new HTTP or HTTPS link:', item.linkUrl)
    if (linkUrl === null) return
    try {
      await api.patch(`/projects/${projectId}/deliverables/${item._id}`, { linkUrl })
      await refetch()
      addToast('Link updated.')
    } catch (err) {
      addToast(err.response?.data?.message || 'Could not update this link.', 'error')
    }
  }

  if (loading) return <Skeleton className="h-40 w-full" />
  if (error) return <p role="alert" className="text-center py-8 text-red-500">{error}</p>

  return (
    <div className="space-y-6">
      {isMember && (
        <div className="rounded-xl border border-gray-200 p-4 dark:border-gray-700 sm:p-6">
          <MultiTypeUploader onSubmit={submit} initialWorkType={preferredWorkType(project, user)} allowMultipleImages titleRequired={false} />
        </div>
      )}

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter final work">
        {deliverableFilterTypes.map(({ id: type, label }) => (
          <button key={type} type="button" aria-pressed={filter === type} onClick={() => setFilter(type)}
            className={`rounded-full border px-3 py-1.5 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${filter === type ? 'border-primary bg-primary text-white' : 'border-gray-200 text-gray-600 hover:border-primary dark:border-gray-600 dark:text-gray-300'}`}>
            {label}
          </button>
        ))}
      </div>

      {visibleDeliverables.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-200 py-10 text-center dark:border-gray-700">
          <Video size={28} className="mx-auto mb-2 text-gray-400" />
          <p className="font-medium text-gray-600 dark:text-gray-300">No final work yet</p>
          <p className="mt-1 text-sm text-gray-400">Submissions, scripts, designs, and links will appear here.</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {visibleDeliverables.map((item) => {
            const submitterId = item.submittedBy?._id?.toString()
            const isSubmitter = submitterId === user?._id?.toString()
            const status = reviewStatus[item.status] || reviewStatus.submitted
            const files = item.fileUrls?.length ? item.fileUrls : item.fileUrl ? [item.fileUrl] : []
            return (
              <article key={item._id} className="min-w-0 space-y-3 rounded-xl bg-gray-50 p-4 dark:bg-gray-800/60">
                {item.type === 'video' && files[0] && (
                  <video src={files[0]} poster={item.thumbnailUrl || undefined} controls preload="metadata" className="max-h-64 w-full rounded-lg bg-black" aria-label={item.title} />
                )}
                {item.type === 'audio' && files[0] && <audio src={files[0]} controls className="w-full" aria-label={item.title} />}
                {item.type === 'document' && files[0] && (
                  <a href={files[0]} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 rounded-lg bg-white p-4 text-sm text-primary hover:underline dark:bg-gray-700">
                    <FileText size={18} /> View / Download {item.originalFileName || 'script'}
                  </a>
                )}
                {item.type === 'image' && files.length > 0 && (
                  <div className="grid grid-cols-2 gap-2">
                    {files.map((src, index) => (
                      <button key={`${src}-${index}`} type="button" onClick={() => setPreviewImage(src)}
                        className="overflow-hidden rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" aria-label={`Zoom image ${index + 1} for ${item.title}`}>
                        <img src={src} alt={`${item.title} option ${index + 1}`} className="h-32 w-full object-cover" loading="lazy" />
                      </button>
                    ))}
                  </div>
                )}
                {item.type === 'link' && (
                  <a href={item.linkUrl || item.fileUrl} target="_blank" rel="noopener noreferrer"
                    className="flex items-center gap-2 rounded-lg bg-white p-4 text-sm text-primary hover:underline dark:bg-gray-700">
                    <ExternalLink size={17} /> Open external work
                  </a>
                )}
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="break-words font-semibold text-gray-800 dark:text-gray-100">{item.title}</h3>
                    <p className="text-xs text-primary">{item.workType}</p>
                  </div>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${status.style}`}>{status.label}</span>
                </div>
                {item.description && <p className="break-words text-sm text-gray-600 dark:text-gray-300">{item.description}</p>}
                <p className="text-xs text-gray-400">
                  Submitted by {item.submittedBy?.displayName || 'Unknown'} · {new Date(item.createdAt).toLocaleDateString()}
                  {item.size ? ` · ${(item.size / (1024 * 1024)).toFixed(2)} MB` : ''}
                </p>
                {item.ownerFeedback && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-900/20 dark:text-amber-200">Owner feedback: {item.ownerFeedback}</p>}

                <div className="flex flex-wrap gap-2 border-t border-gray-200 pt-3 dark:border-gray-700">
                  {(isSubmitter || isOwner) && (
                    <button type="button" onClick={() => remove(item)} className="rounded-lg border border-red-200 px-3 py-1.5 text-xs text-red-600 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400">
                      <Trash2 size={13} className="mr-1 inline" /> Delete
                    </button>
                  )}
                  {isSubmitter && !item.legacyVideo && (
                    item.type === 'link' ? (
                      <button type="button" onClick={() => replaceLink(item)} className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs text-gray-600 hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                        Replace link
                      </button>
                    ) : (
                      <label className="cursor-pointer rounded-lg border border-gray-200 px-3 py-1.5 text-xs text-gray-600 hover:border-primary focus-within:ring-2 focus-within:ring-primary dark:border-gray-600 dark:text-gray-300">
                        Replace file
                        <input type="file" accept={{ video: 'video/mp4,video/webm,video/ogg,video/quicktime', document: 'application/pdf,.pdf,.docx', image: 'image/jpeg,image/png,image/webp', audio: 'audio/mpeg,audio/wav,.mp3,.wav' }[item.type]}
                          multiple={item.type === 'image'} className="sr-only" onChange={(event) => replace(item, Array.from(event.target.files || []))} />
                      </label>
                    )
                  )}
                  {isOwner && (
                    <div className="ml-auto flex flex-wrap gap-2">
                      <input value={feedback[item._id] ?? item.ownerFeedback ?? ''} maxLength={1000}
                        onChange={(event) => setFeedback((previous) => ({ ...previous, [item._id]: event.target.value }))}
                        className="min-w-0 flex-1 rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-xs dark:border-gray-600 dark:bg-gray-900"
                        aria-label={`Review comment for ${item.title}`} placeholder="Optional review comment" />
                      <button type="button" onClick={() => review(item, 'approved')} className="rounded-lg bg-green-600 px-2.5 py-1.5 text-xs text-white hover:bg-green-700">
                        <Check size={13} className="mr-1 inline" /> Approve
                      </button>
                      <button type="button" onClick={() => review(item, 'changes_requested')} className="rounded-lg bg-amber-500 px-2.5 py-1.5 text-xs text-white hover:bg-amber-600">
                        <X size={13} className="mr-1 inline" /> Request changes
                      </button>
                    </div>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}

      {previewImage && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4" role="dialog" aria-modal="true" aria-label="Image preview" onClick={() => setPreviewImage('')}>
          <button ref={previewCloseButton} type="button" onClick={() => setPreviewImage('')} aria-label="Close image preview" className="absolute right-4 top-4 rounded-full bg-white p-2 text-gray-800">
            <X size={20} />
          </button>
          <img src={previewImage} alt="Expanded final work" className="max-h-[90vh] max-w-full rounded-lg object-contain" onClick={(event) => event.stopPropagation()} />
        </div>
      )}
    </div>
  )
}
