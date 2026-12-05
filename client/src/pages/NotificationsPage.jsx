import { useEffect, useState } from 'react'
import { Bell } from 'lucide-react'
import { Badge, Skeleton } from '../components/ui/index.jsx'
import { useFetch } from '../hooks/useFetch'
import api from '../services/api'
import { useToast } from '../context/ToastContext'

export default function NotificationsPage() {
  const { data, loading, refetch } = useFetch('/notifications')
  const notifications = data?.notifications || []
  const { addToast } = useToast()
  const [resolvingInvite, setResolvingInvite] = useState('')
  const [inviteError, setInviteError] = useState('')

  useEffect(() => {
    window.addEventListener('notification:received', refetch)
    return () => window.removeEventListener('notification:received', refetch)
  }, [refetch])

  const markRead = async (id) => {
    await api.patch(`/notifications/${id}/read`)
    refetch()
  }

  const markAllRead = async () => {
    await Promise.all(notifications.filter((n) => !n.readAt).map((n) => api.patch(`/notifications/${n._id}/read`)))
    refetch()
  }

  const undoEnhancement = async (event, notification) => {
    event.stopPropagation()
    try {
      await api.patch(`/ai/suggestions/${notification.relatedEntityId}`, { action: 'revert' })
      await Promise.all([refetch(), api.patch(`/notifications/${notification._id}/read`)])
      addToast('Your original profile text was restored.')
    } catch (error) {
      addToast(error.response?.data?.message || 'Could not undo this enhancement.', 'error')
    }
  }

  const respondToInvite = async (event, notification, status) => {
    event.stopPropagation()
    setResolvingInvite(notification._id)
    setInviteError('')
    try {
      await api.patch(`/requests/${notification.relatedEntityId}`, { status })
      await refetch()
      window.dispatchEvent(new Event('notifications:refresh'))
      addToast(status === 'accepted' ? 'Invitation accepted.' : 'Invitation declined.')
    } catch (error) {
      setInviteError(error.response?.data?.message || 'Could not update this invitation.')
    } finally {
      setResolvingInvite('')
    }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">Notifications</h1>
        {notifications.some((n) => !n.readAt) && (
          <button onClick={markAllRead} className="text-sm text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded">
            Mark all as read
          </button>
        )}
      </div>

      {loading && <div className="space-y-2">{Array(3).fill(0).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}</div>}
      {inviteError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-600">{inviteError}</p>}

      {!loading && notifications.length === 0 ? (
        <div className="text-center py-20 text-gray-400">
          <Bell size={48} className="mx-auto mb-3 opacity-30" />
          <p className="font-medium">No notifications</p>
        </div>
      ) : (
        <div className="space-y-2">
          {notifications.map((n) => (
            <div key={n._id}
            className={`bg-white rounded-card shadow-card p-4 flex gap-3 ${n.type === 'ai_profile_improved' ? '' : 'cursor-pointer'} ${!n.readAt ? 'border-l-4 border-primary' : ''}`}
              onClick={() => !n.readAt && markRead(n._id)}>
              <Bell size={18} className="text-primary shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-gray-800">{n.title}</p>
                <p className="text-xs text-gray-500">{n.body}</p>
                <p className="text-[11px] text-gray-400 mt-1">{new Date(n.createdAt).toLocaleString()}</p>
                {n.type === 'ai_profile_improved' && (
                  <button type="button" onClick={(event) => undoEnhancement(event, n)}
                    className="mt-2 text-xs font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                    Undo AI improvement
                  </button>
                )}
                {n.type === 'project_invite' && (
                  <div className="mt-3 flex gap-2">
                    <button type="button" disabled={resolvingInvite === n._id}
                      onClick={(event) => respondToInvite(event, n, 'accepted')}
                      className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">
                      {resolvingInvite === n._id ? 'Saving...' : 'Accept'}
                    </button>
                    <button type="button" disabled={resolvingInvite === n._id}
                      onClick={(event) => respondToInvite(event, n, 'rejected')}
                      className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-600 disabled:opacity-50">
                      Decline
                    </button>
                  </div>
                )}
              </div>
              {!n.readAt && <Badge color="primary">New</Badge>}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
