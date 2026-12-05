import { randomUUID } from 'crypto'
import { mkdir, unlink, writeFile } from 'fs/promises'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
export const WORK_SAMPLE_UPLOAD_DIR = path.resolve(__dirname, '../../uploads/work-samples')

const EXTENSIONS_BY_MIME_TYPE = {
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/ogg': '.ogv',
  'video/quicktime': '.mov',
  'application/pdf': '.pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'audio/mpeg': '.mp3',
  'audio/wav': '.wav',
  'audio/x-wav': '.wav',
}

export async function saveWorkSampleLocally(buffer, mimeType) {
  const extension = EXTENSIONS_BY_MIME_TYPE[mimeType]
  if (!extension) throw new Error('Unsupported work sample type for local storage')

  await mkdir(WORK_SAMPLE_UPLOAD_DIR, { recursive: true })
  const filename = `${randomUUID()}${extension}`
  await writeFile(path.join(WORK_SAMPLE_UPLOAD_DIR, filename), buffer, { flag: 'wx' })
  return { publicId: `local:${filename}`, url: `/uploads/work-samples/${filename}` }
}

export async function deleteLocalWorkSample(publicId) {
  if (!publicId.startsWith('local:')) return
  const filename = publicId.slice('local:'.length)
  if (!filename || path.basename(filename) !== filename) throw new Error('Invalid local work sample identifier')
  try {
    await unlink(path.join(WORK_SAMPLE_UPLOAD_DIR, filename))
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
}
