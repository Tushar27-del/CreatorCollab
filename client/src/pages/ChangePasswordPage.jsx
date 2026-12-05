import { useState } from 'react'
import Button from '../components/ui/Button'
import { useAuth } from '../context/AuthContext'

export default function ChangePasswordPage() {
  const { changePassword, logout } = useAuth()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    if (newPassword !== confirmPassword) {
      setError('The new passwords do not match.')
      return
    }
    setSaving(true)
    try {
      await changePassword(currentPassword, newPassword)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not change your password.')
    } finally {
      setSaving(false)
    }
  }

  const signOut = async () => {
    try { await logout() } finally { window.location.assign('/login') }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-app-bg p-4 dark:bg-app-bg-dark">
      <form onSubmit={submit} className="w-full max-w-md space-y-5 rounded-card bg-white p-6 shadow-card dark:bg-card-bg-dark">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-gray-100">Change your temporary password</h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Set a new password to continue. Passwords are stored securely as hashes and cannot be viewed later.
          </p>
        </div>
        {error && <p role="alert" className="rounded-lg bg-red-50 px-4 py-2 text-sm text-red-600">{error}</p>}
        <div>
          <label htmlFor="current-password" className="mb-1 block text-sm font-medium">Temporary password</label>
          <input id="current-password" type="password" autoComplete="current-password" required
            value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} className="input-field" />
        </div>
        <div>
          <label htmlFor="new-password" className="mb-1 block text-sm font-medium">New password</label>
          <input id="new-password" type="password" autoComplete="new-password" required minLength={12}
            value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className="input-field" />
          <p className="mt-1 text-xs text-gray-500">At least 12 characters with uppercase, lowercase, a number, and a symbol.</p>
        </div>
        <div>
          <label htmlFor="confirm-password" className="mb-1 block text-sm font-medium">Confirm new password</label>
          <input id="confirm-password" type="password" autoComplete="new-password" required minLength={12}
            value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="input-field" />
        </div>
        <div className="flex gap-3">
          <Button type="submit" loading={saving}>Change password</Button>
          <Button type="button" variant="ghost" disabled={saving} onClick={signOut}>Sign out</Button>
        </div>
      </form>
    </main>
  )
}
