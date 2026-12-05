import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, FolderOpen, Search } from 'lucide-react'
import Button from '../components/ui/Button'
import { Badge, Skeleton } from '../components/ui/index.jsx'
import { useFetch } from '../hooks/useFetch'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'

const statusColor = { open: 'success', in_progress: 'warning', completed: 'primary', archived: 'default' }
const statusLabel = { open: 'Open', in_progress: 'In Progress', completed: 'Completed', archived: 'Archived' }

export default function MyProjectsPage() {
  const navigate = useNavigate()
  const [tab, setTab] = useState('mine')

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Projects</h1>
          <p className="text-sm text-gray-500">Manage or discover projects</p>
        </div>
        <Button onClick={() => navigate('/projects/new')}><Plus size={16} /> New Project</Button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-white rounded-card shadow-card p-1.5">
        {[{ id: 'mine', label: 'My Projects' }, { id: 'discover', label: 'Discover & Enroll' }].map(({ id, label }) => (
          <button key={id} onClick={() => setTab(id)}
            className={`flex-1 rounded-lg px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary
              ${tab === id ? 'bg-primary text-white' : 'text-gray-500 hover:bg-gray-100'}`}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'mine' ? <MyProjectsTab /> : <DiscoverTab />}
    </div>
  )
}

function MyProjectsTab() {
  const navigate = useNavigate()
  const { data, loading, error } = useFetch('/projects/mine')
  const projects = data?.projects || []

  if (loading) return <div className="space-y-3">{Array(3).fill(0).map((_, i) => <Skeleton key={i} className="h-20 w-full" />)}</div>
  if (error) return <p className="text-red-500 text-sm">{error}</p>

  if (projects.length === 0) return (
    <div className="text-center py-20 text-gray-400">
      <FolderOpen size={48} className="mx-auto mb-3 opacity-30" />
      <p className="font-medium">No projects yet</p>
      <Button className="mt-4" onClick={() => navigate('/projects/new')}>Create your first project</Button>
    </div>
  )

  return (
    <div className="space-y-3">
      {projects.map((p) => (
        <div key={p._id} className="bg-white rounded-card shadow-card p-5 flex items-center justify-between gap-4 cursor-pointer hover:shadow-md transition-shadow"
          onClick={() => navigate(`/projects/${p._id}`)}>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-gray-800">{p.title}</p>
            <p className="text-xs text-gray-400 mt-0.5">by {p.owner?.displayName}</p>
            <div className="flex flex-wrap gap-1 mt-1">
              {p.requiredSkills?.map((s) => <Badge key={s} color="primary">{s}</Badge>)}
            </div>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="text-xs text-gray-500">{p.members?.length || 0}/{p.maxMembers} members</span>
            <Badge color={statusColor[p.status]}>{statusLabel[p.status]}</Badge>
          </div>
        </div>
      ))}
    </div>
  )
}

function DiscoverTab() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [query, setQuery] = useState('')
  const { data, loading, error } = useFetch('/projects?status=open')
  const [enrollStatus, setEnrollStatus] = useState({}) // { [projectId]: 'loading' | 'sent' | 'error' | 'member' }

  const allProjects = data?.projects || []
  const projects = allProjects.filter((p) =>
    !query || p.title.toLowerCase().includes(query.toLowerCase()) ||
    p.requiredSkills?.some((s) => s.toLowerCase().includes(query.toLowerCase()))
  )

  const enroll = async (e, project) => {
    e.stopPropagation()
    setEnrollStatus((s) => ({ ...s, [project._id]: 'loading' }))
    try {
      await api.post(`/projects/${project._id}/requests`, {})
      setEnrollStatus((s) => ({ ...s, [project._id]: 'sent' }))
    } catch (err) {
      const msg = err.response?.data?.message || 'error'
      setEnrollStatus((s) => ({ ...s, [project._id]: msg === 'Already a member' ? 'member' : 'error' }))
    }
  }

  const getEnrollButton = (p) => {
    const isMine = p.owner?._id?.toString() === user?._id?.toString()
    const isMember = p.members?.some((m) => (m.user?._id || m.user)?.toString() === user?._id?.toString())
    const st = enrollStatus[p._id]

    if (isMine) return <Badge color="default">Your Project</Badge>
    if (isMember || st === 'member') return <Badge color="success">Enrolled</Badge>
    if (st === 'sent') return <Badge color="primary">Request Sent ✓</Badge>
    if (st === 'error') return <Badge color="danger">Already Requested</Badge>
    return (
      <Button className="text-xs py-1.5 px-4" loading={st === 'loading'}
        onClick={(e) => enroll(e, p)}>
        Enroll
      </Button>
    )
  }

  if (loading) return <div className="space-y-3">{Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)}</div>
  if (error) return <p className="text-red-500 text-sm">{error}</p>

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input value={query} onChange={(e) => setQuery(e.target.value)}
          placeholder="Search projects by title or skill..."
          className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-9 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
      </div>

      {projects.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <p className="text-4xl mb-2">📂</p>
          <p className="font-medium">No open projects found</p>
        </div>
      ) : (
        <div className="space-y-3">
          {projects.map((p) => (
            <div key={p._id} className="bg-white rounded-card shadow-card p-5 flex items-center justify-between gap-4 cursor-pointer hover:shadow-md transition-shadow"
              onClick={() => navigate(`/projects/${p._id}`)}>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-gray-800">{p.title}</p>
                <p className="text-xs text-gray-400 mt-0.5">by {p.owner?.displayName} · {p.members?.length || 0}/{p.maxMembers} members</p>
                <p className="text-xs text-gray-500 mt-1 line-clamp-1">{p.description}</p>
                <div className="flex flex-wrap gap-1 mt-2">
                  {p.requiredSkills?.map((s) => <Badge key={s} color="primary">{s}</Badge>)}
                </div>
              </div>
              <div className="flex flex-col items-end gap-2 shrink-0">
                <Badge color={statusColor[p.status]}>{statusLabel[p.status]}</Badge>
                {getEnrollButton(p)}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
