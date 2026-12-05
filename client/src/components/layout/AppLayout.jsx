import { useState, useEffect } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import Sidebar from './Sidebar'
import Topbar from './Topbar'
import ChatbotWidget from './ChatbotWidget'
import api from '../../services/api'
import { createAuthenticatedSocket } from '../../services/socket'

export default function AppLayout() {
  const location = useLocation()
  const navigate = useNavigate()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [notifCount, setNotifCount] = useState(0)
  const [msgCount, setMsgCount] = useState(0)
  const [activeTaskCount, setActiveTaskCount] = useState(0)
  const canGoBack = location.key !== 'default' && window.history.state?.idx > 0

  const fetchCounts = async () => {
    const [notifications, messages, tasks] = await Promise.allSettled([
      api.get('/dashboard/notification-count'),
      api.get('/dashboard/unread-message-count'),
      api.get('/tasks/mine'),
    ])
    if (notifications.status === 'fulfilled') setNotifCount(notifications.value.data.count || 0)
    if (messages.status === 'fulfilled') setMsgCount(messages.value.data.count || 0)
    if (tasks.status === 'fulfilled') {
      setActiveTaskCount((tasks.value.data.tasks || []).filter((task) => task.status !== 'done').length)
    }
  }

  useEffect(() => {
    const socket = createAuthenticatedSocket()
    socket.on('notification:new', (notification) => {
      if (!notification.readAt) setNotifCount((count) => count + 1)
      if (notification.type === 'project_invite') setMsgCount((count) => count + 1)
      window.dispatchEvent(new Event('notification:received'))
    })
    socket.on('invitation:updated', () => {
      window.dispatchEvent(new Event('invitation:updated'))
      fetchCounts()
    })
    socket.connect()
    fetchCounts()
    window.addEventListener('tasks:updated', fetchCounts)
    window.addEventListener('notifications:refresh', fetchCounts)
    // Refresh counts every 60 seconds
    const interval = setInterval(fetchCounts, 60000)
    return () => {
      socket.disconnect()
      window.removeEventListener('tasks:updated', fetchCounts)
      window.removeEventListener('notifications:refresh', fetchCounts)
      clearInterval(interval)
    }
  }, [])

  return (
    <div className="flex h-screen overflow-hidden bg-app-bg dark:bg-slate-950 transition-colors duration-300">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <div
        className={`fixed inset-y-0 left-0 z-30 lg:static lg:z-auto transition-transform duration-300
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        <Sidebar messageBadge={msgCount} taskBadge={activeTaskCount} />
      </div>

      {/* Main area */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <Topbar
          notifCount={notifCount}
          msgCount={msgCount}
          onMenuToggle={() => setSidebarOpen((o) => !o)}
          onCountsRefresh={fetchCounts}
        />
        <main className="flex-1 overflow-y-auto bg-app-bg dark:bg-slate-950 p-4 lg:p-6 transition-colors duration-300">
          {canGoBack && (
            <button type="button" onClick={() => navigate(-1)}
              className="mb-4 inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-gray-600 hover:bg-white hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:text-gray-300 dark:hover:bg-slate-800"
              aria-label="Go back to the previous page">
              <ArrowLeft size={16} /> Back
            </button>
          )}
          <Outlet />
        </main>
      </div>
      <ChatbotWidget />
    </div>
  )
}
