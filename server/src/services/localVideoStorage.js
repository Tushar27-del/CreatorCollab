import { randomUUID } from 'crypto'
import { mkdir, unlink, writeFile } from 'fs/promises'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
export const VIDEO_UPLOAD_DIR = path.resolve(__dirname, '../../uploads/videos')

const EXTENSIONS_BY_MIME_TYPE = {
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/ogg': '.ogv',
  'video/quicktime': '.mov',
}

export async function saveVideoLocally(buffer, mimeType) {
  const extension = EXTENSIONS_BY_MIME_TYPE[mimeType]
  if (!extension) throw new Error('Unsupported video type for local storage')

  await mkdir(VIDEO_UPLOAD_DIR, { recursive: true })
  const filename = `${randomUUID()}${extension}`
  await writeFile(path.join(VIDEO_UPLOAD_DIR, filename), buffer, { flag: 'wx' })

  return {
    publicId: `local:${filename}`,
    url: `/uploads/videos/${filename}`,
  }
}

export async function deleteLocalVideo(publicId) {
  if (!publicId.startsWith('local:')) return

  const filename = publicId.slice('local:'.length)
  if (!filename || path.basename(filename) !== filename) {
    throw new Error('Invalid local video identifier')
  }

  try {
    await unlink(path.join(VIDEO_UPLOAD_DIR, filename))
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
}
