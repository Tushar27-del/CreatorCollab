import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useFetch } from '../hooks/useFetch'

import WelcomeBanner from '../components/dashboard/WelcomeBanner'
import StatCard from '../components/dashboard/StatCard'
import ProjectCard from '../components/dashboard/ProjectCard'
import ProfileCard from '../components/dashboard/ProfileCard'
import GrowthJourney from '../components/dashboard/GrowthJourney'
import UpcomingTasks from '../components/dashboard/UpcomingTasks'
import CtaBanner from '../components/dashboard/CtaBanner'
import { Skeleton } from '../components/ui/index.jsx'

export default function HomePage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { data: summaryData, loading: loadingSummary } = useFetch('/dashboard/summary')
  const { data: projectsData, loading: loadingProjects } = useFetch('/dashboard/recommended-projects')
  const { data: tasksData, loading: loadingTasks } = useFetch('/dashboard/upcoming-tasks')

  const summary = summaryData || {}
  const projects = projectsData?.projects || []
  const tasks = tasksData?.tasks || []

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_330px]">
      <div className="flex-1 min-w-0 space-y-6">
        <WelcomeBanner name={summary.greetingName || user?.displayName || '...'} />

        <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
          {loadingSummary ? Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-24 w-full" />) : (
            <>
              <StatCard type="projects"  value={summary.stats?.projects ?? 0} />
              <StatCard type="tasks"     value={summary.stats?.tasksAssigned ?? 0} />
              <StatCard type="people"    value={summary.stats?.peopleConnected ?? 0} />
              <StatCard type="portfolio" value={summary.stats?.portfolioProjects ?? 0} />
            </>
          )}
        </div>

        <section>
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="font-bold text-gray-800">Recommended Projects</h2>
              <p className="text-xs text-gray-500">Projects that match your skills and interests</p>
            </div>
            <button className="text-sm text-primary font-medium hover:underline focus-visible:outline-none" onClick={() => navigate('/projects')}>
              View All →
            </button>
          </div>
          {loadingProjects ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {Array(3).fill(0).map((_, i) => <Skeleton key={i} className="h-40 w-full" />)}
            </div>
          ) : projects.length === 0 ? (
            <p className="text-sm text-gray-400 py-8 text-center">No recommended projects yet. Create one!</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {projects.map((p) => <ProjectCard key={p._id} project={p} />)}
            </div>
          )}
        </section>

        <CtaBanner />
      </div>

      <aside className="hidden xl:flex flex-col gap-5 w-[330px] shrink-0">
        <ProfileCard user={user} profileStrength={summary.profileStrength || 0} />
        <GrowthJourney currentStep={summary.growthStep ?? 1} />
        {loadingTasks ? <Skeleton className="h-40 w-full" /> : <UpcomingTasks tasks={tasks} />}
      </aside>
    </div>
  )
}
