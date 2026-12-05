import { NavLink } from 'react-router-dom'
import {
  Home, Users, FolderOpen, CheckSquare, MessageCircle,
  TrendingUp, Star, Briefcase, User, Settings, UsersRound,
} from 'lucide-react'

const navItems = [
  { to: '/', label: 'Home', icon: Home, exact: true },
  { to: '/discover', label: 'Find Collaborators', icon: Users },
  { to: '/projects', label: 'My Projects', icon: FolderOpen },
  { to: '/tasks', label: 'Tasks', icon: CheckSquare },
  { to: '/messages', label: 'Messages', icon: MessageCircle, badge: 'messages' },
  { to: '/growth', label: 'Growth', icon: TrendingUp },
  { to: '/feedback', label: 'Feedback', icon: Star },
  { to: '/portfolio', label: 'Portfolio', icon: Briefcase },
]

const bottomItems = [
  { to: '/profile', label: 'Profile', icon: User },
  { to: '/settings', label: 'Settings', icon: Settings },
]

export default function Sidebar({ messageBadge = 0, taskBadge = 0, collapsed = false }) {
  const linkClass = ({ isActive }) =>
    `group flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200
     ${isActive
       ? 'bg-white text-[#292D70] shadow-lg shadow-black/10'
       : 'text-[#C9CCE8] hover:bg-white/10 hover:text-white'
     } ${collapsed ? 'justify-center' : ''}`

  return (
    <aside
      className={`flex flex-col h-screen bg-gradient-to-b from-[#0F1330] to-[#2A2F6B] text-white dark:text-gray-100
        transition-all duration-300 ${collapsed ? 'w-16' : 'w-[287px]'} shrink-0 shadow-xl shadow-indigo-950/10`}
      aria-label="Main navigation"
    >
      {/* Logo */}
      <div className={`mx-3 mt-4 mb-5 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-4 ${collapsed ? 'justify-center px-2' : ''}`}>
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-400/30 to-indigo-400/10 ring-1 ring-white/10">
          <UsersRound size={20} className="text-primary" />
        </div>
        {!collapsed && (
          <div>
            <p className="text-base font-bold leading-tight">
              <span className="text-white">Creator</span>
              <span className="text-primary">Collab</span>
            </p>
            <p className="text-[10px] text-[#C9CCE8]/60 tracking-wide">Create Collaborate Grow</p>
          </div>
        )}
      </div>

      {/* Main nav */}
      <nav className="flex-1 overflow-y-auto scrollbar-hide px-3">
        {!collapsed && <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[#AEB3E2]/55">Workspace</p>}
        <div className="space-y-1">
        {navItems.map(({ to, label, icon: Icon, badge, exact }) => (
          <NavLink key={to} to={to} end={exact} className={linkClass} title={collapsed ? label : undefined}>
            {({ isActive }) => (
            <>
            <div className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors ${isActive ? 'bg-primary/10' : 'bg-white/[0.04] group-hover:bg-white/10'}`}>
              <Icon size={17} />
              {badge === 'messages' && messageBadge > 0 && (
                <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white ring-2 ring-[#1b2050]">
                  {messageBadge > 99 ? '99+' : messageBadge}
                </span>
              )}
              {to === '/tasks' && taskBadge > 0 && (
                <span className={`absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-bold text-white ring-2 ring-[#1b2050] ${isActive ? 'bg-amber-500' : 'bg-indigo-400'}`}>
                  {taskBadge > 99 ? '99+' : taskBadge}
                </span>
              )}
            </div>
            {!collapsed && <span className="flex-1">{label}</span>}
            {!collapsed && to === '/tasks' && taskBadge > 0 && (
              <span className={`text-[10px] font-semibold ${isActive ? 'text-amber-600' : 'text-[#AEB3E2]'}`}>{taskBadge}</span>
            )}
            </>
            )}
          </NavLink>
        ))}
        </div>

        <div className="my-5 border-t border-white/10" />

        {!collapsed && <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[#AEB3E2]/55">Account</p>}
        <div className="space-y-1">
        {bottomItems.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} className={linkClass} title={collapsed ? label : undefined}>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/[0.04] transition-colors group-hover:bg-white/10"><Icon size={17} /></span>
            {!collapsed && <span>{label}</span>}
          </NavLink>
        ))}
        </div>
      </nav>

      {/* Promo card */}
      {!collapsed && (
        <div className="m-3 rounded-2xl border border-white/10 bg-gradient-to-br from-[#343A88]/80 to-[#252A65]/80 p-4 relative overflow-hidden">
          <div className="absolute -right-5 -top-8 h-24 w-24 rounded-full bg-violet-400/15 blur-xl" />
          <p className="relative text-sm font-bold bg-gradient-to-r from-white to-violet-300 bg-clip-text text-transparent leading-snug">
            Better Creators Together
          </p>
          <p className="relative mt-1 text-[11px] text-[#C9CCE8]/70">
            Find the right people. Build amazing content.
          </p>
          <div className="relative mt-3 flex gap-1.5">
            <span className="h-1.5 w-8 rounded-full bg-violet-300" />
            <span className="h-1.5 w-2 rounded-full bg-white/30" />
          </div>
        </div>
      )}
    </aside>
  )
}
