import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { chat } from '../src/services/chatbotService.js'

const originalApiKey = process.env.OPENAI_API_KEY
const originalFetch = globalThis.fetch

after(() => {
  if (originalApiKey === undefined) delete process.env.OPENAI_API_KEY
  else process.env.OPENAI_API_KEY = originalApiKey
  globalThis.fetch = originalFetch
})

test('Kylie answers common questions without an API key', async () => {
  delete process.env.OPENAI_API_KEY
  const result = await chat('How do I find collaborators?')
  assert.match(result.reply, /Find Collaborators/)
  assert.equal(result.history.at(-1).role, 'assistant')
})

test('Kylie handles the suggested video-editor question in offline mode', async () => {
  delete process.env.OPENAI_API_KEY
  const result = await chat('How do I find a video editor?')
  assert.match(result.reply, /Find Collaborators/)
  assert.doesNotMatch(result.reply, /offline mode|no AI provider/i)
})

test('Kylie does not mistake the word "which" for a greeting', async () => {
  delete process.env.OPENAI_API_KEY
  const result = await chat('Which projects should I explore?')
  assert.doesNotMatch(result.reply, /^Hi!/)
})

test('Kylie describes the growth journey without XP or level claims', async () => {
  delete process.env.OPENAI_API_KEY
  const result = await chat('How does my growth work?')
  assert.match(result.reply, /Growth Journey/)
  assert.doesNotMatch(result.reply, /XP|level/i)
})

test('Kylie falls back to local answers when an optional provider fails', async () => {
  process.env.OPENAI_API_KEY = 'test-key'
  globalThis.fetch = async () => {
    throw new Error('provider unavailable')
  }
  const result = await chat('How do I create a project?')
  assert.match(result.reply, /New Project/)
  assert.equal(result.history.at(-1).role, 'assistant')
})
