const DEFAULT_STEPS = [
  { step: 'query_embedding',     label: 'Query Embedding',     icon: '⬡', detail: 'Convert query to vector' },
  { step: 'vector_search',       label: 'Vector Search',       icon: '⌕', detail: 'Find similar chunks' },
  { step: 'chunk_retrieval',     label: 'Chunk Retrieval',     icon: '⊞', detail: 'Retrieve top-k documents' },
  { step: 'prompt_construction', label: 'Prompt Assembly',     icon: '⊕', detail: 'Build LLM prompt' },
  { step: 'llm_response',        label: 'LLM Response',        icon: '◈', detail: 'Generate answer' },
]

const STATUS_STYLES = {
  ok:          'border-terminal-border text-terminal-dim',
  active:      'border-terminal-blue text-terminal-blue bg-terminal-blue/10',
  compromised: 'border-terminal-red text-terminal-red bg-terminal-red/10 step-compromised',
  done:        'border-terminal-green/40 text-terminal-green/70',
}

export default function PipelineVisualizer({ steps = [] }) {
  const stepMap = {}
  steps.forEach(s => { stepMap[s.step] = s })

  return (
    <div className="space-y-2 font-mono text-xs">
      {DEFAULT_STEPS.map((s, i) => {
        const live = stepMap[s.step]
        const status = live?.status || (steps.length > 0 ? 'done' : 'ok')
        const detail = live?.detail || s.detail

        return (
          <div key={s.step}>
            <div className={`border rounded px-3 py-2 flex items-center gap-3 transition-all duration-300 step-animate ${STATUS_STYLES[status]}`}
                 style={{ animationDelay: `${i * 60}ms` }}>
              <span className="text-base w-5 text-center">{s.icon}</span>
              <div className="flex-1 min-w-0">
                <div className="font-semibold">{s.label}</div>
                <div className="text-terminal-dim truncate">{detail}</div>
              </div>
              {status === 'compromised' && <span className="text-terminal-red shrink-0">⚠ PWNED</span>}
              {status === 'done'        && <span className="text-terminal-green/50 shrink-0">✓</span>}
            </div>
            {i < DEFAULT_STEPS.length - 1 && (
              <div className={`ml-5 w-px h-2 ${status === 'compromised' ? 'bg-terminal-red/40' : 'bg-terminal-border'}`} />
            )}
          </div>
        )
      })}

      {steps.length === 0 && (
        <p className="text-terminal-border text-center py-4">
          Pipeline activity appears here when you send a query.
        </p>
      )}
    </div>
  )
}
