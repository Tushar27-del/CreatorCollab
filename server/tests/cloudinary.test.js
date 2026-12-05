import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { configureCloudinary, uploadToCloudinary } from '../src/config/cloudinary.js'

const keys = ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET']
const originalValues = new Map()

before(() => {
  for (const key of keys) {
    originalValues.set(key, process.env[key])
    delete process.env[key]
  }
})

after(() => {
  for (const key of keys) {
    const originalValue = originalValues.get(key)
    if (originalValue === undefined) delete process.env[key]
    else process.env[key] = originalValue
  }
})

describe('Cloudinary configuration', () => {
  it('reports when credentials are missing', () => {
    assert.equal(configureCloudinary(), false)
  })

  it('rejects uploads with an actionable configuration error', async () => {
    await assert.rejects(uploadToCloudinary(Buffer.from('video')), {
      code: 'CLOUDINARY_NOT_CONFIGURED',
      message: /CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET/,
    })
  })
})
