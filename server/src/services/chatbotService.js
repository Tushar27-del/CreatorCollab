/**
 * Chatbot Service
 * Uses a configured OpenAI-compatible provider when available and local answers otherwise.
 */

import { SYSTEM_PROMPT } from './chatbotKnowledge.js'

const MAX_HISTORY = 10  // keep last N message pairs to limit token usage

/**
 * Local guidance for common CreatorCollab questions.
 */
function ruleBasedFallback(message, history = []) {
  const normalizedMessage = message.trim().toLocaleLowerCase().replace(/[.!?]+$/g, '')
  if (/^(hi|hello|hey|good morning|good afternoon|good evening|what can you do)$/.test(normalizedMessage)) {
    return "Hi! I'm Kylie, your CreatorCollab assistant. I can guide you through finding collaborators, projects, tasks, profile settings, feedback, and your growth journey. What would you like to do?"
  }

  const latestUserMessage = [...history].reverse().find((entry) => (
    entry?.role === 'user' && typeof entry.content === 'string'
  ))?.content || ''
  const isShortFollowUp = normalizedMessage.length < 32 &&
    /\b(that|this|it|there|how|where|why|what about)\b/.test(normalizedMessage)
  const m = `${isShortFollowUp ? latestUserMessage : ''} ${normalizedMessage}`.toLocaleLowerCase()

  if (/\b(find|search|discover|looking for)\b/.test(m) &&
    /\b(collaborat\w*|creator\w*|editor\w*|writer\w*|designer\w*|photograph\w*|animator\w*|voiceover|people|partner\w*)\b/.test(m)) {
    return 'To find collaborators:\n1. Go to **Find Collaborators** (/discover).\n2. Search by name or skill in the search bar.\n3. Click skill chips to filter by specific skills.\n4. Click a creator card to view their profile.\n5. Open a project and use the Members tab to invite them.'
  }
  if (m.includes('create') && m.includes('project')) {
    return 'To create a project:\n1. Go to **My Projects** (/projects).\n2. Click **New Project**.\n3. Fill in the title, description, required skills, and other details.\n4. Click **Create Project**. You become the owner automatically.'
  }
  if (m.includes('join') && m.includes('project')) {
    return 'To join a project:\n1. Find an open project on /discover or /projects.\n2. Open the project detail page.\n3. Click **Request to Join**.\n4. The owner will accept or reject your request.\n5. If accepted, you receive a notification and are added as a member.'
  }
  if (m.includes('invite') || m.includes('invitation')) {
    return 'To invite a creator, open your project and go to the **Members** tab. Choose a creator or recommendation and send the invitation. You can review invitations and updates from your notifications.'
  }
  if (m.includes('skill') || m.includes('alias')) {
    return 'Skills on CreatorCollab support aliases. For example, "Video Editor" and "Video Editing" are treated as the same skill. You can add custom skills in **Settings** (/settings). Duplicates are prevented automatically.'
  }
  if (m.includes('task')) {
    return 'To manage tasks:\n1. Open a project and go to the **Tasks** tab.\n2. Type a task title and press Enter or click **Add**.\n3. Update task status using the dropdown (To Do → In Progress → In Review → Done).\n4. View all your tasks at /tasks.'
  }
  if (m.includes('feedback') || m.includes('review') || m.includes('rating')) {
    return 'To leave feedback:\n1. The project must be marked as **Completed** by the owner.\n2. Open the project and go to the **Feedback** tab.\n3. Select a collaborator, give a 1–5 star rating, and add a comment.\n4. You can only review each person once per project.'
  }
  if (m.includes('portfolio')) {
    return 'To manage your portfolio:\n1. Go to **Portfolio** (/portfolio).\n2. Click **Add Item**.\n3. Fill in the title, description, your role, and an optional external URL.\n4. Portfolio items appear on your public profile.'
  }
  if (m.includes('profile') || m.includes('bio') || m.includes('headline') || m.includes('enhance')) {
    return 'To update your profile, open **Settings** (/settings) and edit your bio, headline, skills, interests, or experience level. On your dashboard, **Enhance** prepares local smart suggestions from your own profile and portfolio text. Review each suggestion before applying it; applied suggestions can be undone.'
  }
  if (m.includes('message') || m.includes('chat')) {
    return 'Project members can chat in real time from the **Chat** tab on a project page. For direct conversations, open **Messages** (/messages).'
  }
  if (m.includes('register') || m.includes('sign up') || m.includes('account')) {
    return 'To create an account:\n1. Go to /register.\n2. Enter your Display Name, Username, Email, and a password (min 8 characters).\n3. Click **Register**. You are logged in automatically.'
  }
  if (m.includes('login') || m.includes('sign in') || m.includes('log in')) {
    return 'To log in:\n1. Go to /login.\n2. Enter your email and password.\n3. Click **Login**. Your session lasts 7 days.'
  }
  if (m.includes('recommend')) {
    return 'Collaborator recommendations appear in the **Members** tab of a project. They are scored by skill match (50%), experience & portfolio (20%), interest alignment (15%), collaboration history (10%), and availability (5%). Each recommendation includes an explanation.'
  }
  if (m.includes('notification')) {
    return 'View your notifications at /notifications. You receive notifications for join requests, accepted/rejected requests, and other events. Click a notification to mark it as read.'
  }
  if (m.includes('growth') || m.includes('xp') || m.includes('level') || m.includes('journey')) {
    return 'Track your progress at **Growth Journey** (/growth). The page shows six milestones: join a project, contribute to tasks, receive feedback, complete a project, add to your portfolio, and unlock new opportunities.'
  }

  return null
}

/**
 * Send a message and get a response.
 * @param {string} message - user's message
 * @param {Array}  history - [{role:'user'|'assistant', content:string}]
 * @returns {Promise<{reply:string, history:Array}>}
 */
export async function chat(message, history = []) {
  const apiKey = process.env.OPENAI_API_KEY
  const baseURL = process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1'
  const model   = process.env.OPENAI_MODEL    || 'gpt-3.5-turbo'

  // Trim history to last MAX_HISTORY pairs
  const trimmedHistory = history.slice(-MAX_HISTORY * 2)

  if (!apiKey) {
    const fallback = ruleBasedFallback(message, trimmedHistory)
    const reply = fallback ||
      "I can help with CreatorCollab guides for finding collaborators, creating projects, tasks, skills, profiles, feedback, portfolios, and your growth journey. Ask me about one of those topics and I’ll point you to the right steps."

    return {
      reply,
      history: [...trimmedHistory, { role: 'user', content: message }, { role: 'assistant', content: reply }],
    }
  }

  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    ...trimmedHistory,
    { role: 'user', content: message },
  ]

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 15000)

  try {
    const response = await fetch(`${baseURL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ model, messages, max_tokens: 500, temperature: 0.5 }),
      signal: controller.signal,
    })

    clearTimeout(timeout)

    if (!response.ok) {
      const err = await response.json().catch(() => ({}))
      throw new Error(err.error?.message || `LLM API error ${response.status}`)
    }

    const data = await response.json()
    const reply = data.choices?.[0]?.message?.content?.trim() || 'Sorry, I could not generate a response.'

    return {
      reply,
      history: [...trimmedHistory, { role: 'user', content: message }, { role: 'assistant', content: reply }],
    }
  } catch (err) {
    clearTimeout(timeout)
    const fallback = ruleBasedFallback(message, trimmedHistory)
    const reply = fallback ||
      "I can still help with CreatorCollab guides for finding collaborators, projects, tasks, skills, profiles, feedback, portfolios, and your growth journey."
    return {
      reply,
      history: [...trimmedHistory, { role: 'user', content: message }, { role: 'assistant', content: reply }],
    }
  }
}
