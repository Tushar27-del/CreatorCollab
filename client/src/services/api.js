import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  headers: { 'Content-Type': 'application/json' },
})

// Attach JWT from localStorage on every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('cc_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// On 401, clear token and redirect to login
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const isAuthSubmission = /^\/auth\/(login|register)\/?$/.test(err.config?.url || '')
    if (err.response?.status === 401 && !isAuthSubmission) {
      localStorage.removeItem('cc_token')
      window.location.href = '/login'
    }
    return Promise.reject(err)
  }
)

export default api

// Video upload helper
export async function uploadVideo(projectId, file, title, description) {
  const token = localStorage.getItem('cc_token')
  const formData = new FormData()
  formData.append('video', file)
  if (title) formData.append('title', title)
  if (description) formData.append('description', description)
  
  const res = await fetch(`${import.meta.env.VITE_API_BASE_URL || '/api/v1'}/tasks/upload-video/${projectId}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  })
  
  if (!res.ok) {
    const err = await res.json()
    throw new Error(err.message || 'Upload failed')
  }
  return res.json()
}

export async function getProjectVideos(projectId) {
  const token = localStorage.getItem('cc_token')
  const res = await fetch(`${import.meta.env.VITE_API_BASE_URL || '/api/v1'}/tasks/project/${projectId}/videos`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!res.ok) throw new Error('Failed to load videos')
  return res.json()
}

export async function deleteVideo(videoId) {
  const token = localStorage.getItem('cc_token')
  const res = await fetch(`${import.meta.env.VITE_API_BASE_URL || '/api/v1'}/tasks/video/${videoId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!res.ok) throw new Error('Delete failed')
  return res.json()
}

export async function downloadVideo(videoId) {
  const token = localStorage.getItem('cc_token')
  const res = await fetch(`${import.meta.env.VITE_API_BASE_URL || '/api/v1'}/tasks/video/${videoId}/download`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!res.ok) throw new Error('Download failed')
  return res.json()
}
