import { useState, useRef, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { MessageCircle, X, Send, Trash2, RotateCcw, ChevronDown } from 'lucide-react'
import api from '../../services/api'

const SUGGESTED = [
  'How do I find a video editor?',
  'How do I create a project?',
  'How do skills and aliases work?',
  'How do I join a project?',
  'How do recommendations work?',
  'How do I leave feedback?',
]

// Route navigation shortcuts the chatbot can suggest
const NAV_ACTIONS = [
  { label: 'Find Collaborators', path: '/discover' },
  { label: 'My Projects', path: '/projects' },
  { label: 'Edit Profile', path: '/settings' },
  { label: 'My Tasks', path: '/tasks' },
  { label: 'Portfolio', path: '/portfolio' },
  { label: 'Growth', path: '/growth' },
]

function formatMessage(text) {
  // Convert **bold**, numbered lists, and newlines to JSX
  const lines = text.split('\n')
  return lines.map((line, i) => {
    if (/^\d+\.\s/.test(line)) {
      return (
        <div key={i} className="flex gap-2 my-0.5">
          <span className="text-primary font-semibold shrink-0">{line.match(/^\d+/)[0]}.</span>
          <span dangerouslySetInnerHTML={{ __html: line.replace(/^\d+\.\s/, '').replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>') }} />
        </div>
      )
    }
    if (line.trim() === '') return <div key={i} className="h-1" />
    return (
      <p key={i} className="my-0.5" dangerouslySetInnerHTML={{ __html: line.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>') }} />
    )
  })
}

export default function ChatbotWidget() {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState([
    { role: 'assistant', content: "Hi! I'm Kylie, your CreatorCollab assistant. I can explain features, help you find collaborators, guide you through projects, and show you how to use the platform. What would you like to do?" }
  ])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const bottomRef = useRef(null)
  const inputRef = useRef(null)
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
      inputRef.current?.focus()
    }
  }, [messages, open])

  const send = async (text) => {
    const msg = (text || input).trim()
    if (!msg || loading) return
    setInput('')
    setError('')
    setMessages((m) => [...m, { role: 'user', content: msg }])
    setLoading(true)
    try {
      const res = await api.post('/chatbot/message', { message: msg })
      setMessages((m) => [...m, { role: 'assistant', content: res.data.reply }])
    } catch (err) {
      const errMsg = err.response?.data?.message || 'Assistant is temporarily unavailable. Please try again.'
      setError(errMsg)
      setMessages((m) => [...m, { role: 'assistant', content: `⚠️ ${errMsg}` }])
    } finally {
      setLoading(false)
    }
  }

  const clearChat = async () => {
    try { await api.delete('/chatbot/history') } catch { /* ignore */ }
    setMessages([{
      role: 'assistant',
      content: "Hi! I'm Kylie, your CreatorCollab assistant. How can I help you?"
    }])
    setError('')
  }

  // Context-aware hint based on current route
  const routeHint = {
    '/discover': 'Tip: Ask me how skill search and aliases work.',
    '/projects': 'Tip: Ask me how to create or manage a project.',
    '/settings': 'Tip: Ask me how to add skills or update your profile.',
    '/tasks': 'Tip: Ask me how task statuses work.',
    '/portfolio': 'Tip: Ask me how to add portfolio items.',
    '/growth': 'Tip: Ask me about the milestones in your Growth Journey.',
  }[location.pathname]

  return (
    <>
      {/* Floating button */}
      <button
        onClick={() => setOpen((o) => !o)}
        className="fixed bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-white shadow-lg hover:bg-indigo-700 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        aria-label={open ? 'Close assistant' : 'Open Kylie AI assistant'}
      >
        {open ? <ChevronDown size={22} /> : <MessageCircle size={22} />}
        {!open && (
          <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-green-500 text-[9px] font-bold text-white">AI</span>
        )}
      </button>

      {/* Chat panel */}
      {open && (
        <div className="fixed bottom-24 right-6 z-50 flex w-[360px] max-w-[calc(100vw-24px)] flex-col rounded-2xl bg-white shadow-2xl border border-gray-200 overflow-hidden"
          style={{ height: '520px' }}
          role="dialog"
          aria-label="Kylie AI Assistant"
        >
          {/* Header */}
          <div className="flex items-center gap-3 bg-primary px-4 py-3 text-white shrink-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20 text-sm font-bold">K</div>
            <div className="flex-1">
              <p className="text-sm font-semibold">Kylie</p>
              <p className="text-xs text-indigo-200">CreatorCollab Assistant</p>
            </div>
            <button onClick={clearChat} className="p-1 hover:bg-white/20 rounded-lg transition-colors focus-visible:outline-none" aria-label="Clear conversation" title="Clear chat">
              <Trash2 size={15} />
            </button>
            <button onClick={() => setOpen(false)} className="p-1 hover:bg-white/20 rounded-lg transition-colors focus-visible:outline-none" aria-label="Close assistant">
              <X size={15} />
            </button>
          </div>

          {/* Route hint */}
          {routeHint && (
            <div className="bg-indigo-50 px-4 py-2 text-xs text-primary border-b border-indigo-100 shrink-0">{routeHint}</div>
          )}

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
            {messages.map((m, i) => (
              <div key={i} className={`flex gap-2 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
                {m.role === 'assistant' && (
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-white text-xs font-bold mt-0.5">K</div>
                )}
                <div className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-primary text-white rounded-tr-sm'
                    : 'bg-gray-100 text-gray-800 rounded-tl-sm'
                }`}>
                  {m.role === 'assistant' ? formatMessage(m.content) : m.content}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex gap-2">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-white text-xs font-bold">K</div>
                <div className="bg-gray-100 rounded-2xl rounded-tl-sm px-4 py-3">
                  <div className="flex gap-1">
                    {[0,1,2].map((i) => (
                      <div key={i} className="h-2 w-2 rounded-full bg-gray-400 animate-bounce" style={{ animationDelay: `${i * 0.15}s` }} />
                    ))}
                  </div>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Suggested questions (shown when only greeting exists) */}
          {messages.length <= 1 && (
            <div className="px-4 pb-2 shrink-0">
              <p className="text-xs text-gray-400 mb-2">Suggested questions:</p>
              <div className="flex flex-wrap gap-1.5">
                {SUGGESTED.map((q) => (
                  <button key={q} onClick={() => send(q)}
                    className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs text-primary hover:bg-indigo-100 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary">
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Quick navigation */}
          <div className="px-4 pb-2 shrink-0">
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {NAV_ACTIONS.map((a) => (
                <button key={a.path} onClick={() => { navigate(a.path); setOpen(false) }}
                  className="shrink-0 rounded-full border border-gray-200 bg-white px-3 py-1 text-xs text-gray-600 hover:border-primary hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary">
                  {a.label}
                </button>
              ))}
            </div>
          </div>

          {/* Input */}
          <div className="flex gap-2 border-t border-gray-100 px-3 py-3 shrink-0">
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }}
              placeholder="Ask me anything..."
              maxLength={1000}
              className="flex-1 rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
              aria-label="Message input"
              disabled={loading}
            />
            <button
              onClick={() => send()}
              disabled={!input.trim() || loading}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-white hover:bg-indigo-700 disabled:opacity-40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              aria-label="Send message"
            >
              <Send size={15} />
            </button>
          </div>
        </div>
      )}
    </>
  )
}
