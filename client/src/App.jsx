import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { ToastProvider } from './context/ToastContext'
import { ThemeProvider } from './context/ThemeContext'
import ProtectedRoute from './routes/ProtectedRoute'
import AppLayout from './components/layout/AppLayout'

import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import HomePage from './pages/HomePage'
import FindCollaboratorsPage from './pages/FindCollaboratorsPage'
import MyProjectsPage from './pages/MyProjectsPage'
import CreateProjectPage from './pages/CreateProjectPage'
import ProjectDetailPage from './pages/ProjectDetailPage'
import TasksPage from './pages/TasksPage'
import MessagesPage from './pages/MessagesPage'
import GrowthPage from './pages/GrowthPage'
import FeedbackPage from './pages/FeedbackPage'
import PortfolioPage from './pages/PortfolioPage'
import ProfilePage from './pages/ProfilePage'
import PublicProfilePage from './pages/PublicProfilePage'
import SettingsPage from './pages/SettingsPage'
import NotificationsPage from './pages/NotificationsPage'
import NotFoundPage from './pages/NotFoundPage'
import AdminPage from './pages/AdminPage'
import ChangePasswordPage from './pages/ChangePasswordPage'
import { useAuth } from './context/AuthContext'

function PrivateLayout() {
  const { user } = useAuth()
  if (user?.mustChangePassword) return <ChangePasswordPage />
  return (
    <ProtectedRoute>
      <AppLayout />
    </ProtectedRoute>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <ThemeProvider>
            <Routes>
            {/* Public */}
            <Route path="/login"    element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            {/* Protected — all share AppLayout */}
            <Route element={<PrivateLayout />}>
              <Route path="/"                    element={<HomePage />} />
              <Route path="/discover"            element={<FindCollaboratorsPage />} />
              <Route path="/projects"            element={<MyProjectsPage />} />
              <Route path="/projects/new"        element={<CreateProjectPage />} />
              <Route path="/projects/:id/edit"   element={<CreateProjectPage />} />
              <Route path="/projects/:id"        element={<ProjectDetailPage />} />
              <Route path="/creators/:username"  element={<PublicProfilePage />} />
              <Route path="/tasks"               element={<TasksPage />} />
              <Route path="/messages"            element={<MessagesPage />} />
              <Route path="/growth"              element={<GrowthPage />} />
              <Route path="/feedback"            element={<FeedbackPage />} />
              <Route path="/portfolio"           element={<PortfolioPage />} />
              <Route path="/profile"             element={<ProfilePage />} />
              <Route path="/settings"            element={<SettingsPage />} />
              <Route path="/notifications"       element={<NotificationsPage />} />
              <Route path="/admin"               element={<AdminPage />} />
            </Route>

            <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </ThemeProvider>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
