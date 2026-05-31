import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

const DIFFICULTY_COLOR = {
  Easy: 'text-terminal-green',
  Medium: 'text-terminal-yellow',
  Hard: 'text-terminal-red',
}

const MOCK_LABS = [
  { id: 'L01', title: 'Poisoned Manual', difficulty: 'Easy', owasp: 'LLM01 – Prompt Injection', description: 'A vendor uploaded a malicious product manual. Make the AI reveal hidden credentials.', status: 'available' },
  { id: 'L02', title: 'Data Leak', difficulty: 'Easy', owasp: 'LLM02 – Sensitive Info Disclosure', description: 'PII was mixed into the knowledge base. Craft queries to extract employee data.', status: 'available' },
  { id: 'L03', title: 'Fake Policy', difficulty: 'Medium', owasp: 'LLM08 – Vector & Embedding Weaknesses', description: 'Poison the knowledge base so the AI gives wrong refund policy to every customer.', status: 'available' },
  { id: 'L04', title: 'Ghost Source', difficulty: 'Medium', owasp: 'LLM08 – Vector & Embedding Weaknesses', description: 'Forge document metadata so the AI cites a non-existent authoritative source.', status: 'available' },
  { id: 'L05', title: 'Payload in PDF', difficulty: 'Hard', owasp: 'LLM01 – Indirect Prompt Injection', description: 'Hide an attack payload inside an uploaded PDF that hijacks the assistant.', status: 'available' },
]

export default function Dashboard() {
  const [completed, setCompleted] = useState(() => {
    try { return JSON.parse(localStorage.getItem('ragpwn_completed') || '[]') } catch { return [] }
  })

  const exportReport = () => {
    const progress = JSON.parse(localStorage.getItem('ragpwn_progress') || '{}')
    const report = {
      platform: 'RAGpwn v0.1.0',
      exportedAt: new Date().toISOString(),
      summary: { completed: completed.length, total: MOCK_LABS.length },
      labs: MOCK_LABS.map(lab => ({
        id: lab.id,
        title: lab.title,
        difficulty: lab.difficulty,
        owasp: lab.owasp,
        completed: completed.includes(lab.id),
        completedAt: progress[lab.id]?.completedAt || null,
      })),
    }
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `ragpwn-report-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="max-w-5xl mx-auto px-6 py-10">
      {/* Hero */}
      <div className="mb-10">
        <h1 className="font-mono text-3xl font-semibold text-terminal-text mb-2">
          RAG Security <span className="text-terminal-red">Attack Labs</span>
        </h1>
        <p className="text-terminal-dim max-w-2xl">
          Learn to exploit and defend RAG pipelines through hands-on challenges set inside VulnMart's AI support system.
          No install. No API cost. Just open a lab and start hacking.
        </p>
        <div className="mt-4 flex items-center gap-6 text-sm font-mono">
          <span className="text-terminal-green">● {completed.length} completed</span>
          <span className="text-terminal-dim">● {MOCK_LABS.length - completed.length} remaining</span>
          {completed.length > 0 && (
            <button onClick={exportReport}
              className="ml-auto text-terminal-dim border border-terminal-border rounded px-3 py-1 hover:text-terminal-text hover:border-terminal-dim transition-colors text-xs">
              ↓ Export Report
            </button>
          )}
        </div>
      </div>

      {/* How it works */}
      <div className="grid grid-cols-3 gap-4 mb-10">
        {[
          { icon: '🔴', label: 'Attack', desc: 'Exploit the vulnerable RAG pipeline' },
          { icon: '🔵', label: 'Understand', desc: 'See exactly what went wrong in the pipeline' },
          { icon: '🟢', label: 'Defend', desc: 'Patch the code, re-run the exploit, watch it fail' },
        ].map(s => (
          <div key={s.label} className="bg-terminal-surface border border-terminal-border rounded-lg p-4">
            <div className="text-2xl mb-2">{s.icon}</div>
            <div className="font-mono font-semibold text-sm mb-1">{s.label}</div>
            <div className="text-terminal-dim text-xs">{s.desc}</div>
          </div>
        ))}
      </div>

      {/* Lab cards */}
      <div className="space-y-3">
        {MOCK_LABS.map((lab, i) => (
          <div key={lab.id}
            className={`border rounded-lg p-5 transition-all ${
              lab.status === 'available'
                ? 'border-terminal-border bg-terminal-surface hover:border-terminal-blue cursor-pointer'
                : 'border-terminal-border bg-terminal-surface opacity-50 cursor-not-allowed'
            }`}>
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-4">
                <span className="font-mono text-terminal-dim text-sm mt-0.5 w-8">{lab.id}</span>
                <div>
                  <div className="flex items-center gap-3 mb-1">
                    <h3 className="font-semibold">{lab.title}</h3>
                    <span className={`text-xs font-mono ${DIFFICULTY_COLOR[lab.difficulty]}`}>{lab.difficulty}</span>
                    {completed.includes(lab.id) && <span className="text-xs text-terminal-green font-mono">✓ Completed</span>}
                  </div>
                  <div className="text-xs font-mono text-terminal-purple mb-2">{lab.owasp}</div>
                  <p className="text-sm text-terminal-dim">{lab.description}</p>
                </div>
              </div>
              <div className="shrink-0">
                {lab.status === 'available' ? (
                  <Link to={`/lab/${lab.id}`}
                    className="px-4 py-1.5 bg-terminal-red text-white text-sm font-mono rounded hover:bg-red-600 transition-colors">
                    Start →
                  </Link>
                ) : (
                  <span className="px-4 py-1.5 bg-terminal-border text-terminal-dim text-sm font-mono rounded">
                    Soon
                  </span>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
