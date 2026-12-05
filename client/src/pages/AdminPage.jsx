import { useState } from 'react'
import { Shield, Users, Clock, Search, ChevronDown, ChevronUp } from 'lucide-react'
import { Avatar, Badge, Skeleton } from '../components/ui/index.jsx'
import { useFetch } from '../hooks/useFetch'
import { useAuth } from '../context/AuthContext'
import { useNavigate } from 'react-router-dom'
import api from '../services/api'

export default function AdminPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [expandedUser, setExpandedUser] = useState(null)
  const [loginHistory, setLoginHistory] = useState({})
  const [historyLoading, setHistoryLoading] = useState(null)

  const { data: statsData, loading: statsLoading } = useFetch('/admin/stats')
  const { data: usersData, loading: usersLoading } = useFetch(`/admin/users?q=${q}&limit=50`)

  if (user?.accessRole !== 'admin') {
    return (
      <div className="text-center py-20">
        <Shield size={48} className="mx-auto mb-3 text-red-400" />
        <p className="font-semibold text-gray-700">Admin access required</p>
        <button onClick={() => navigate('/')} className="mt-3 text-sm text-primary hover:underline">Go Home</button>
      </div>
    )
  }

  const loadHistory = async (userId) => {
    if (expandedUser === userId) { setExpandedUser(null); return }
    setExpandedUser(userId)
    if (loginHistory[userId]) return
    setHistoryLoading(userId)
    try {
      const res = await api.get(`/admin/users/${userId}/login-history`)
      setLoginHistory((h) => ({ ...h, [userId]: res.data.history }))
    } catch { setLoginHistory((h) => ({ ...h, [userId]: [] })) }
    finally { setHistoryLoading(null) }
  }

  const stats = statsData || {}
  const users = usersData?.users || []

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Shield size={24} className="text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Admin Dashboard</h1>
          <p className="text-sm text-gray-500">Platform overview and user management</p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        {statsLoading ? Array(3).fill(0).map((_, i) => <Skeleton key={i} className="h-20 w-full" />) : (
          <>
            <div className="bg-white rounded-card shadow-card p-4 text-center">
              <p className="text-3xl font-bold text-primary">{stats.totalUsers ?? 0}</p>
              <p className="text-xs text-gray-500 mt-1">Total Users</p>
            </div>
            <div className="bg-white rounded-card shadow-card p-4 text-center">
              <p className="text-3xl font-bold text-green-600">{stats.newToday ?? 0}</p>
              <p className="text-xs text-gray-500 mt-1">Registered Today</p>
            </div>
            <div className="bg-white rounded-card shadow-card p-4 text-center">
              <p className="text-3xl font-bold text-indigo-500">{stats.recentLogins?.length ?? 0}</p>
              <p className="text-xs text-gray-500 mt-1">Active Today</p>
            </div>
          </>
        )}
      </div>

      {/* User list */}
      <div className="bg-white rounded-card shadow-card p-6 space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <h2 className="font-semibold text-gray-700 flex items-center gap-2"><Users size={16} /> Registered Users</h2>
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search users..."
              className="rounded-xl border border-gray-200 pl-8 pr-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 w-56" />
          </div>
        </div>

        {usersLoading && <div className="space-y-2">{Array(5).fill(0).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)}</div>}

        {!usersLoading && users.length === 0 && <p className="text-sm text-gray-400 text-center py-8">No users found</p>}

        {!usersLoading && users.map((u) => (
          <div key={u._id} className="border border-gray-100 rounded-xl overflow-hidden">
            <div className="flex items-center gap-3 p-3 cursor-pointer hover:bg-gray-50 transition-colors"
              onClick={() => loadHistory(u._id)}>
              <Avatar src={u.avatarUrl} name={u.displayName} size="sm" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-800">{u.displayName}</p>
                <p className="text-xs text-gray-400">@{u.username} · {u.email}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Badge color="default" className="capitalize">{u.experienceLevel}</Badge>
                {u.accessRole === 'admin' && <Badge color="primary">Admin</Badge>}
                <span className="text-xs text-gray-400">{new Date(u.createdAt).toLocaleDateString()}</span>
                {expandedUser === u._id ? <ChevronUp size={14} className="text-gray-400" /> : <ChevronDown size={14} className="text-gray-400" />}
              </div>
            </div>

            {expandedUser === u._id && (
              <div className="border-t border-gray-100 bg-gray-50 p-3">
                <p className="text-xs font-semibold text-gray-600 mb-2 flex items-center gap-1"><Clock size={12} /> Login History</p>
                {historyLoading === u._id && <Skeleton className="h-10 w-full" />}
                {!historyLoading && loginHistory[u._id]?.length === 0 && (
                  <p className="text-xs text-gray-400">No login history</p>
                )}
                {!historyLoading && (loginHistory[u._id] || []).slice(0, 10).map((h, i) => (
                  <div key={i} className="flex items-center gap-3 py-1.5 border-b border-gray-100 last:border-0">
                    <Badge color={h.status === 'success' ? 'success' : 'danger'} className="shrink-0">{h.status}</Badge>
                    <span className="text-xs text-gray-600">{new Date(h.date).toLocaleString()}</span>
                    <span className="text-xs text-gray-400 truncate">{h.ip}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
