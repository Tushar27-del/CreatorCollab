import { io } from 'socket.io-client'

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || ''
const socketUrl = /^https?:\/\//i.test(apiBaseUrl) ? new URL(apiBaseUrl).origin : undefined

export function createAuthenticatedSocket() {
  return io(socketUrl, {
    auth: { token: localStorage.getItem('cc_token') },
    autoConnect: false,
  })
}
