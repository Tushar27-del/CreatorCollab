import { MessageCircle } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { Avatar, Badge, Skeleton } from '../components/ui/index.jsx'
import Button from '../components/ui/Button'
import { useFetch } from '../hooks/useFetch'
import api from '../services/api'
import { useToast } from '../context/ToastContext'

const statusColor = { open: 'success', in_progress: 'warning', completed: 'primary', archived: 'default' }

export default function MessagesPage() {
  const navigate = useNavigate()
  const { data, loading } = useFetch('/projects/mine')
  const { data: invitationData, loading: invitationsLoading, refetch: refetchInvitations } = useFetch('/requests/mine')
  const projects = data?.projects || []
  const invitations = invitationData?.requests || []
  const [updatingInvite, setUpdatingInvite] = useState('')
  const [inviteError, setInviteError] = useState('')
  const { addToast } = useToast()

  useEffect(() => {
    const refreshInvitations = () => refetchInvitations()
    window.addEventListener('notification:received', refreshInvitations)
    window.addEventListener('invitation:updated', refreshInvitations)
    return () => {
      window.removeEventListener('notification:received', refreshInvitations)
      window.removeEventListener('invitation:updated', refreshInvitations)
    }
  }, [refetchInvitations])

  const respondToInvite = async (request, status) => {
    setUpdatingInvite(request._id)
    setInviteError('')
    try {
      await api.patch(`/requests/${request._id}`, { status })
      await refetchInvitations()
      window.dispatchEvent(new Event('notifications:refresh'))
      addToast(status === 'accepted' ? `Joined ${request.project.title}.` : 'Invitation declined.')
    } catch (error) {
      setInviteError(error.response?.data?.message || 'Could not update this invitation.')
    } finally {
      setUpdatingInvite('')
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-800">Messages</h1>
        <p className="text-sm text-gray-500">Project chat rooms — select a project to open its chat</p>
      </div>

      <section aria-labelledby="invitations-heading" className="space-y-3">
        <h2 id="invitations-heading" className="text-lg font-semibold text-gray-800">Project invitations</h2>
        {inviteError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-600">{inviteError}</p>}
        {invitationsLoading && <Skeleton className="h-20 w-full" />}
        {!invitationsLoading && invitations.length === 0 && (
          <p className="rounded-card bg-white p-4 text-sm text-gray-400 shadow-card">No pending invitations</p>
        )}
        {!invitationsLoading && invitations.map((request) => (
          <div key={request._id} className="flex flex-wrap items-center gap-3 rounded-card bg-white p-4 shadow-card">
            <Avatar src={request.sender?.avatarUrl} name={request.sender?.displayName} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-gray-800">{request.project?.title}</p>
              <p className="text-xs text-gray-500">Invited by {request.sender?.displayName}</p>
            </div>
            <Button className="text-xs" loading={updatingInvite === request._id}
              disabled={Boolean(updatingInvite)} onClick={() => respondToInvite(request, 'accepted')}>Accept</Button>
            <Button variant="outline" className="text-xs" disabled={Boolean(updatingInvite)}
              onClick={() => respondToInvite(request, 'rejected')}>Decline</Button>
          </div>
        ))}
      </section>

      {loading && (
        <div className="space-y-3">
          {Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-20 w-full" />)}
        </div>
      )}

      {!loading && projects.length === 0 && (
        <div className="text-center py-20 text-gray-400">
          <MessageCircle size={48} className="mx-auto mb-3 opacity-30" />
          <p className="font-medium">No projects yet</p>
          <p className="text-sm">Join or create a project to start chatting with collaborators</p>
        </div>
      )}

      {!loading && projects.length > 0 && (
        <div className="space-y-3">
          {projects.map((p) => (
            <button
              key={p._id}
              onClick={() => navigate(`/projects/${p._id}?tab=chat`)}
              className="w-full bg-white rounded-card shadow-card p-4 flex items-center gap-4 hover:shadow-md hover:border-primary/30 border border-transparent transition-all text-left"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-primary">
                <MessageCircle size={20} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-gray-800 text-sm truncate">{p.title}</p>
                <p className="text-xs text-gray-400 mt-0.5">
                  {p.members?.length || 0} member{(p.members?.length || 0) !== 1 ? 's' : ''} · {p.platform}
                </p>
              </div>
              <Badge color={statusColor[p.status]} className="shrink-0 capitalize">
                {p.status?.replace('_', ' ')}
              </Badge>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
