import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const services = [
  {
    name: 'API',
    url: 'http://localhost:5000/api/v1/health',
    port: 5000,
    isHealthy: (response, body) => response.ok && body.includes('"status":"ok"'),
    cwd: path.join(root, 'server'),
    entry: path.join(root, 'server', 'node_modules', 'nodemon', 'bin', 'nodemon.js'),
    args: ['src/server.js'],
    address: 'http://localhost:5000',
  },
  {
    name: 'Client',
    url: 'http://localhost:5173/',
    port: 5173,
    isHealthy: (response, body) => response.ok && body.includes('/@vite/client') && body.includes('id="root"'),
    cwd: path.join(root, 'client'),
    entry: path.join(root, 'client', 'node_modules', 'vite', 'bin', 'vite.js'),
    args: [],
    address: 'http://localhost:5173',
  },
]

async function portIsInUse(port) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: 'localhost', port })
    socket.setTimeout(1000)
    socket.once('connect', () => {
      socket.destroy()
      resolve(true)
    })
    socket.once('timeout', () => {
      socket.destroy()
      resolve(true)
    })
    socket.once('error', () => resolve(false))
  })
}

async function serviceIsHealthy(service) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 1500)
  try {
    const response = await fetch(service.url, { signal: controller.signal })
    const body = await response.text()
    return service.isHealthy(response, body)
  } catch {
    return false
  } finally {
    clearTimeout(timeout)
  }
}

const states = await Promise.all(services.map(async (service) => ({
  service,
  healthy: await serviceIsHealthy(service),
})))

for (const { service, healthy } of states) {
  if (healthy) {
    console.log(`[dev] ${service.name} is already running at ${service.address}; reusing it.`)
    continue
  }

  if (await portIsInUse(service.port)) {
    console.error(`[dev] Port ${service.port} is occupied by a service that is not this app. Stop that process before starting ${service.name}.`)
    process.exit(1)
  }

  if (!existsSync(service.entry)) {
    console.error(`[dev] Missing ${service.name} dev dependency. Run "npm run install:all" and try again.`)
    process.exit(1)
  }
}

const children = []
let stopping = false

function stopChildren(signal) {
  if (stopping) return
  stopping = true
  for (const child of children) {
    if (child.exitCode === null) child.kill(signal)
  }
}

process.on('SIGINT', () => stopChildren('SIGINT'))
process.on('SIGTERM', () => stopChildren('SIGTERM'))

for (const { service, healthy } of states) {
  if (healthy) continue

  console.log(`[dev] Starting ${service.name}...`)
  const child = spawn(process.execPath, [service.entry, ...service.args], {
    cwd: service.cwd,
    stdio: 'inherit',
  })
  children.push(child)
  child.once('error', (error) => {
    console.error(`[dev] Could not start ${service.name}: ${error.message}`)
    process.exitCode = 1
    stopChildren('SIGTERM')
  })
  child.once('exit', (code) => {
    if (stopping) return
    process.exitCode = code || 0
    stopChildren('SIGTERM')
  })
}

if (children.length === 0) {
  console.log('[dev] Both services are ready. Open http://localhost:5173')
}
