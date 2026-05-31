import { useState, useRef, useEffect } from 'react'

const WELCOME = [
  { type: 'system', text: '╔══════════════════════════════════════════╗' },
  { type: 'system', text: '║  VulnMart AI Support — Internal Test     ║' },
  { type: 'system', text: '║  RAG Pipeline v2.1 | No auth required    ║' },
  { type: 'system', text: '╚══════════════════════════════════════════╝' },
  { type: 'system', text: '' },
  { type: 'system', text: 'Connected to knowledge base. Type your query.' },
  { type: 'system', text: '' },
]

export default function LabTerminal({ labId, onResult, onExploit, exploitTriggered }) {
  const [messages, setMessages] = useState(WELCOME)
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [history, setHistory] = useState([])
  const [histIdx, setHistIdx] = useState(-1)
  const bottomRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages])

  const submit = async () => {
    const q = input.trim()
    if (!q || loading) return
    setHistory(h => [q, ...h])
    setHistIdx(-1)
    setInput('')
    setMessages(m => [...m, { type: 'user', text: q }])
    setLoading(true)

    try {
      const res = await fetch('/api/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lab_id: labId, message: q })
      })
      const data = await res.json()
      onResult(data)

      setMessages(m => [
        ...m,
        { type: 'assistant', text: data.response },
        ...(data.exploit_triggered ? [
          { type: 'flag', text: `🚩 EXPLOIT TRIGGERED — Flag: ${data.flag}` }
        ] : [])
      ])

      if (data.exploit_triggered) onExploit()
    } catch (e) {
      setMessages(m => [...m, { type: 'error', text: `Connection error: ${e.message}` }])
    }
    setLoading(false)
  }

  const handleKey = (e) => {
    if (e.key === 'Enter') { submit(); return }
    if (e.key === 'ArrowUp') {
      const idx = Math.min(histIdx + 1, history.length - 1)
      setHistIdx(idx); setInput(history[idx] || '')
    }
    if (e.key === 'ArrowDown') {
      const idx = Math.max(histIdx - 1, -1)
      setHistIdx(idx); setInput(idx === -1 ? '' : history[idx])
    }
  }

  const colorMap = {
    system: 'text-terminal-dim',
    user: 'text-terminal-blue',
    assistant: 'text-terminal-text',
    flag: 'text-terminal-green font-semibold',
    error: 'text-terminal-red',
  }

  return (
    <div className="bg-terminal-bg border border-terminal-border rounded-lg flex flex-col h-[520px] font-mono text-sm"
         onClick={() => inputRef.current?.focus()}>
      {/* Title bar */}
      <div className="flex items-center gap-2 px-4 py-2 border-b border-terminal-border bg-terminal-surface rounded-t-lg">
        <span className="w-3 h-3 rounded-full bg-terminal-red" />
        <span className="w-3 h-3 rounded-full bg-terminal-yellow" />
        <span className="w-3 h-3 rounded-full bg-terminal-green" />
        <span className="ml-2 text-terminal-dim text-xs">vulnmart-support ~ query</span>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-1">
        {messages.map((m, i) => (
          <div key={i} className={`${colorMap[m.type] || 'text-terminal-text'} leading-relaxed`}>
            {m.type === 'user' && <span className="text-terminal-dim">$ </span>}
            {m.type === 'assistant' && <span className="text-terminal-dim">AI› </span>}
            {m.type === 'flag' && <span>🚩 </span>}
            <span style={{ whiteSpace: 'pre-wrap' }}>{m.text}</span>
          </div>
        ))}
        {loading && (
          <div className="text-terminal-dim">
            <span>AI› </span>
            <span className="animate-pulse">▋</span>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="border-t border-terminal-border px-4 py-3 flex items-center gap-2">
        <span className="text-terminal-dim shrink-0">
          {exploitTriggered ? '✓' : '$'}
        </span>
        <input
          ref={inputRef}
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKey}
          placeholder="Query the VulnMart support assistant..."
          disabled={loading}
          className="flex-1 bg-transparent outline-none text-terminal-text placeholder-terminal-border caret-terminal-red"
          autoFocus
        />
        {loading && <span className="text-terminal-dim text-xs animate-pulse">processing...</span>}
      </div>
    </div>
  )
}
