import { Link } from 'react-router-dom'

export default function Navbar() {
  return (
    <nav className="border-b border-terminal-border bg-terminal-surface px-6 py-3 flex items-center justify-between">
      <Link to="/" className="flex items-center gap-3">
        <span className="text-terminal-red font-mono font-semibold text-lg">⚡ RAGpwn</span>
        <span className="text-terminal-dim text-sm font-mono">RAG Security Labs</span>
      </Link>
      <div className="flex items-center gap-4 text-sm text-terminal-dim font-mono">
        <span>v0.1.0</span>
        <a href="https://genai.owasp.org/llm-top-10/" target="_blank" rel="noreferrer"
           className="hover:text-terminal-blue transition-colors">OWASP LLM Top 10</a>
      </div>
    </nav>
  )
}
