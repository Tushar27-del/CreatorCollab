import { useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, Bell, MessageCircle, ChevronDown, Menu, Sun, Moon } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useTheme } from '../../context/ThemeContext'
import { Avatar } from '../ui/index.jsx'
import { useToast } from '../../context/ToastContext'

let debounceTimer

export default function Topbar({ notifCount = 0, msgCount = 0, onMenuToggle, onCountsRefresh }) {
  const { user, logout } = useAuth()
  const { addToast } = useToast()
  const { darkMode, toggleDarkMode } = useTheme()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [dropOpen, setDropOpen] = useState(false)
  const handleLogout = async () => {
    try {
      await logout()
    } catch {
      addToast('Signed out here, but the server could not record the logout.', 'error')
    } finally {
      navigate('/login')
      setDropOpen(false)
    }
  }

  const handleSearch = useCallback((e) => {
    const val = e.target.value
    setQuery(val)
    clearTimeout(debounceTimer)
    debounceTimer = setTimeout(() => {
      if (val.trim()) navigate(`/discover?q=${encodeURIComponent(val.trim())}`)
    }, 300)
  }, [navigate])

  return (
    <header className="flex h-[74px] items-center gap-4 bg-white dark:bg-slate-900 px-6 shadow-sm dark:shadow-black/20 shrink-0 border-b border-transparent dark:border-slate-800 transition-colors duration-300">
      {/* Mobile menu toggle */}
      <button
        className="lg:hidden p-2 rounded-lg hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        onClick={onMenuToggle}
        aria-label="Toggle navigation"
      >
        <Menu size={20} />
      </button>

      {/* Search */}
      <div className="relative flex-1 max-w-[590px]">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          type="search"
          value={query}
          onChange={handleSearch}
          placeholder="Search creators, projects, skills..."
          className="w-full rounded-xl bg-[#F4F6FB] dark:bg-slate-800 py-2.5 pl-9 pr-4 text-sm text-gray-700 dark:text-gray-100
            placeholder:text-gray-400 dark:placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/30"
          aria-label="Search creators, projects, skills"
        />
      </div>

      <div className="ml-auto flex items-center gap-1">
        {/* Dark mode toggle */}
        <button
          className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          onClick={toggleDarkMode}
          aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
          aria-pressed={darkMode}
          title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {darkMode ? <Sun size={20} className="text-yellow-400" /> : <Moon size={20} className="text-gray-600" />}
        </button>

        {/* Bell */}
        <button
          className="relative p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          onClick={() => { navigate('/notifications'); onCountsRefresh?.() }}
          aria-label={`Notifications${notifCount > 0 ? `, ${notifCount} unread` : ''}`}
        >
          <Bell size={20} className="text-gray-600" />
          {notifCount > 0 && (
            <span className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[9px] font-bold text-white">
              {notifCount > 99 ? '99+' : notifCount}
            </span>
          )}
        </button>

        {/* Chat */}
        <button
          className="relative p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          onClick={() => navigate('/messages')}
          aria-label={`Messages${msgCount > 0 ? `, ${msgCount} unread` : ''}`}
        >
          <MessageCircle size={20} className="text-gray-600" />
          {msgCount > 0 && (
            <span className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[9px] font-bold text-white">
              {msgCount > 99 ? '99+' : msgCount}
            </span>
          )}
        </button>

        {/* User dropdown */}
        <div className="relative">
          <button
            className="flex items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-gray-100 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            onClick={() => setDropOpen((o) => !o)}
            aria-haspopup="true"
            aria-expanded={dropOpen}
          >
            <Avatar src={user?.avatarUrl} name={user?.displayName || 'User'} size="sm" />
            <div className="hidden sm:block text-left">
              <p className="text-sm font-semibold leading-tight">{user?.displayName || 'User'}</p>
              <p className="text-xs text-gray-500">{user?.role || 'Creator'}</p>
            </div>
            <ChevronDown size={14} className="text-gray-400" />
          </button>

          {dropOpen && (
            <div className="absolute right-0 top-full mt-1 w-44 rounded-xl bg-white dark:bg-slate-800 shadow-lg dark:shadow-black/30 border border-gray-100 dark:border-slate-700 py-1 z-50">
              <button
                className="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 dark:hover:bg-slate-700"
                onClick={() => { navigate('/profile'); setDropOpen(false) }}
              >
                My Profile
              </button>
              <button
                className="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 dark:hover:bg-slate-700"
                onClick={() => { navigate('/settings'); setDropOpen(false) }}
              >
                Settings
              </button>
              <hr className="my-1 border-gray-100 dark:border-slate-700" />
              <button
                className="w-full px-4 py-2 text-left text-sm text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40"
                onClick={handleLogout}
              >
                Log out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
