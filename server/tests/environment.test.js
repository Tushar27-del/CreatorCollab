import assert from 'node:assert/strict'
import { test } from 'node:test'
import { validateEnvironment } from '../src/config/env.js'

const validProductionEnvironment = {
  NODE_ENV: 'production',
  MONGODB_URI: 'mongodb+srv://app:encoded-password@cluster.mongodb.net/creatorcollab',
  JWT_SECRET: 'a-production-secret-with-at-least-32-characters',
  CLIENT_URL: 'https://creatorcollab.example.com',
  CLOUDINARY_CLOUD_NAME: 'creatorcollab',
  CLOUDINARY_API_KEY: '123456789',
  CLOUDINARY_API_SECRET: 'a-cloudinary-secret',
}

test('requires MongoDB and JWT configuration in every environment', () => {
  assert.throws(() => validateEnvironment({}), /MONGODB_URI/)
  assert.doesNotThrow(() => validateEnvironment({
    NODE_ENV: 'development',
    MONGODB_URI: 'mongodb://127.0.0.1:27017/creatorcollab',
    JWT_SECRET: 'development-secret',
  }))
})

test('requires secure production origins and persistent upload storage credentials', () => {
  assert.doesNotThrow(() => validateEnvironment(validProductionEnvironment))
  assert.throws(() => validateEnvironment({
    ...validProductionEnvironment,
    JWT_SECRET: 'short',
  }), /JWT_SECRET/)
  assert.throws(() => validateEnvironment({
    ...validProductionEnvironment,
    CLIENT_URL: 'http://creatorcollab.example.com',
  }), /CLIENT_URL/)
  assert.throws(() => validateEnvironment({
    ...validProductionEnvironment,
    CLIENT_URL: 'https://creatorcollab.example.com/',
  }), /CLIENT_URL/)
  assert.throws(() => validateEnvironment({
    ...validProductionEnvironment,
    CLOUDINARY_API_SECRET: 'your_cloudinary_api_secret_here',
  }), /CLOUDINARY_API_SECRET/)
})
