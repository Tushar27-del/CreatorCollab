import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Camera, Clapperboard, Eye, EyeOff, LockKeyhole, Mail, Mic, UsersRound, Video } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import Button from '../components/ui/Button'
import './login.css'

export default function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ identifier: '', password: '' })
  const [showPw, setShowPw] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }))

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await login(form.identifier, form.password)
      navigate('/')
    } catch (err) {
      setError(err.response?.data?.message || (
        err.request
          ? 'Unable to reach the server. Check your connection and try again.'
          : 'Login failed. Please try again.'
      ))
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="login-page">
      <div className="login-grid" aria-hidden="true" />
      <div className="login-orb login-orb-one" aria-hidden="true" />
      <div className="login-orb login-orb-two" aria-hidden="true" />
      <div className="login-orb login-orb-three" aria-hidden="true" />
      <div className="login-chip login-chip-one" aria-hidden="true"><Camera size={22} /></div>
      <div className="login-chip login-chip-two" aria-hidden="true"><Clapperboard size={22} /></div>
      <div className="login-chip login-chip-three" aria-hidden="true"><Mic size={22} /></div>
      <div className="login-chip login-chip-four" aria-hidden="true"><Video size={22} /></div>

      <div className="login-card-wrap">
        <div className="login-card">
          {/* Logo */}
          <div className="login-brand">
            <div className="login-logo">
              <UsersRound size={22} />
            </div>
            <span>
              <span>Creator</span>
              <b>Collab</b>
            </span>
          </div>

          <h1 className="login-title">Welcome back</h1>
          <p className="login-subtitle">Sign in to continue creating</p>

          {error && (
            <div role="alert" className="login-error">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="login-form">
            <div className="login-field">
              <label htmlFor="identifier">Email or username</label>
              <div className="login-input-wrap">
                <Mail className="login-input-icon" size={18} aria-hidden="true" />
                <input
                  id="identifier" name="identifier" type="text" autoComplete="username" required
                  value={form.identifier} onChange={handleChange}
                  placeholder="you@example.com or username"
                />
              </div>
            </div>

            <div className="login-field">
              <label htmlFor="password">Password</label>
              <div className="login-input-wrap">
                <LockKeyhole className="login-input-icon" size={18} aria-hidden="true" />
                <input
                  id="password" name="password" type={showPw ? 'text' : 'password'} autoComplete="current-password" required
                  value={form.password} onChange={handleChange}
                  placeholder="••••••••"
                />
                <button
                  type="button" onClick={() => setShowPw((s) => !s)}
                  className="login-eye"
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                >
                  {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <Button type="submit" loading={loading} className="login-submit">
              Sign In
            </Button>
          </form>

          <p className="login-footer">
            Don't have an account?{' '}
            <Link to="/register">Sign up</Link>
          </p>
        </div>
      </div>
    </main>
  )
}
