/**
 * export-collections.js
 * Exports all MongoDB collections to JSON files in database/exports/
 * Run: node database/export-collections.js
 * Requires MONGODB_URI in server/.env
 */
import 'dotenv/config'
import mongoose from 'mongoose'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const EXPORT_DIR = path.join(__dirname, 'exports')
if (!fs.existsSync(EXPORT_DIR)) fs.mkdirSync(EXPORT_DIR, { recursive: true })

const COLLECTIONS = [
  'users',
  'projects',
  'tasks',
  'messages',
  'collaborationrequests',
  'feedbacks',
  'portfolioitems',
  'notifications',
]

async function exportCollections() {
  const uri = process.env.MONGODB_URI
  if (!uri) { console.error('MONGODB_URI not set. Copy server/.env values here or set the variable.'); process.exit(1) }

  await mongoose.connect(uri)
  console.log('Connected to MongoDB Atlas')

  const db = mongoose.connection.db
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)

  for (const name of COLLECTIONS) {
    try {
      const docs = await db.collection(name).find({}).toArray()
      // Redact passwordHash from users export
      const safe = docs.map((d) => {
        const { passwordHash, ...rest } = d
        return rest
      })
      const filePath = path.join(EXPORT_DIR, `${name}.json`)
      fs.writeFileSync(filePath, JSON.stringify(safe, null, 2))
      console.log(`  ✓ ${name}: ${safe.length} documents → exports/${name}.json`)
    } catch (err) {
      console.warn(`  ✗ ${name}: ${err.message}`)
    }
  }

  // Write export metadata
  fs.writeFileSync(
    path.join(EXPORT_DIR, '_meta.json'),
    JSON.stringify({ exportedAt: new Date().toISOString(), collections: COLLECTIONS }, null, 2)
  )

  console.log(`\nExport complete at ${timestamp}`)
  await mongoose.disconnect()
}

exportCollections().catch((err) => { console.error(err); process.exit(1) })
