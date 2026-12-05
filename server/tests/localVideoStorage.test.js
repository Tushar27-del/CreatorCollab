import { after, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'fs/promises'
import { deleteLocalVideo, saveVideoLocally } from '../src/services/localVideoStorage.js'

const savedVideoIds = []

after(async () => {
  await Promise.all(savedVideoIds.map((id) => deleteLocalVideo(id)))
})

describe('Local video storage', () => {
  it('stores supported videos and returns a URL served by the app', async () => {
    const contents = Buffer.from('video test')
    const saved = await saveVideoLocally(contents, 'video/mp4')
    savedVideoIds.push(saved.publicId)

    assert.match(saved.publicId, /^local:[0-9a-f-]+\.mp4$/i)
    assert.match(saved.url, /^\/uploads\/videos\/[0-9a-f-]+\.mp4$/i)

    const filename = saved.publicId.slice('local:'.length)
    assert.deepEqual(
      await readFile(new URL(`../uploads/videos/${filename}`, import.meta.url)),
      contents
    )
  })

  it('rejects unsupported video types', async () => {
    await assert.rejects(saveVideoLocally(Buffer.from('video test'), 'video/x-unknown'), {
      message: 'Unsupported video type for local storage',
    })
  })
})
