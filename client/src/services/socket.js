import { io } from 'socket.io-client'

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || ''

const socketUrl = /^https?:\/\//i.test(apiBaseUrl)
  ? new URL(apiBaseUrl).origin
  : window.location.origin

export function createAuthenticatedSocket() {
  return io(socketUrl, {
    path: '/api/socket.io/',
    transports: ['websocket'],
    auth: {
      token: localStorage.getItem('cc_token'),
    },
    autoConnect: false,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10000,
  })
}