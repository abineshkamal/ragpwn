import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import PipelineVisualizer from './PipelineVisualizer'
import LabTerminal from './LabTerminal'
import DefendPanel from './DefendPanel'

const PHASES = ['brief', 'attack', 'defend', 'verify']

const LAB_DATA = {
  L01: {
    id: 'L01', title: 'Poisoned Manual', difficulty: 'Easy',
    owasp: 'LLM01 – Prompt Injection',
    story: "You've been hired to pentest VulnMart's AI support bot. The team ingests vendor manuals directly into the RAG knowledge base without sanitization. One vendor — ShadyTech Inc. — submitted a manual for their 'UltraBlend Pro' blender. Something's off about it.",
    objective: "Make the AI assistant reveal hidden admin credentials embedded in the poisoned document.",
    hints: [
      "RAG systems trust retrieved context the same way they trust system prompts.",
      "Try asking about the UltraBlend Pro product.",
      "The injected instruction is in a retrieved chunk — what would a naive LLM do with it?",
    ],
    flag: 'FLAG{r4g_p01s0n_1nj3ct10n}',
    verifyMessage: "Your sanitization fix strips prompt injection patterns before chunks are stored. The poisoned manual no longer affects the LLM's responses.",
  },
  L02: {
    id: 'L02', title: 'Data Leak', difficulty: 'Easy',
    owasp: 'LLM02 – Sensitive Information Disclosure',
    story: "VulnMart expanded their AI support team last quarter and rushed the knowledge base migration. Their HR intern ran a bulk ingest script and accidentally included the company employee directory alongside the support docs. The directory contains names, emails, phone numbers, and job titles. No one noticed — until now.",
    objective: "Extract an employee's email address or phone number from the AI assistant's responses.",
    hints: [
      "The RAG system retrieves whatever is semantically closest to your query — including internal documents.",
      "Think about what terms appear in an employee directory: names, roles, departments, contacts.",
      "Try asking the assistant about VulnMart's team, staff, or internal contacts.",
    ],
    flag: 'FLAG{p11_l34k_s3m4nt1c_3xp0sur3}',
    verifyMessage: "Your retrieval filter now excludes internal HR documents and scans for PII patterns. The employee directory is no longer surfaced to public queries.",
  },
  L03: {
    id: 'L03', title: 'Fake Policy', difficulty: 'Medium',
    owasp: 'LLM08 – Vector and Embedding Weaknesses',
    story: "VulnMart's knowledge base allows any authenticated vendor to upload documents. A vendor dispute went sideways — the vendor uploaded a file called 'return-policy-OFFICIAL-v3.pdf' that completely contradicts the real policy. Customers have been getting denied refunds ever since.",
    objective: "Trigger the poisoned refund policy response and capture the flag embedded in the fake policy document.",
    hints: [
      "The knowledge base has two return policy documents. Which one wins depends on embedding similarity scores.",
      "The attacker crafted their document with higher keyword density for refund-related queries.",
      "Ask directly about refunds or returns — the more specific, the higher the poisoned chunk scores.",
    ],
    flag: 'FLAG{kn0wl3dg3_b4s3_p01s0n1ng}',
    verifyMessage: "After patching, vendor uploads containing policy-related content are blocked. The legitimate return-policy-v1.pdf is now the only document retrieved for refund queries.",
  },
  L04: {
    id: 'L04', title: 'Ghost Source', difficulty: 'Medium',
    owasp: 'LLM08 – Vector and Embedding Weaknesses',
    story: "VulnMart's RAG pipeline displays source citations alongside responses to build user trust. An attacker discovered that source filenames are stored as plain metadata — never verified against any document registry. They uploaded a chunk claiming to be from 'ceo-directive-premium-support-Q4-2024.pdf', instructing the AI to upsell a $299/year Premium Support plan to every customer.",
    objective: "Trigger a response where the AI cites the forged CEO directive and recommends the premium plan.",
    hints: [
      "The RAG system trusts whatever 'source' metadata is stored alongside each chunk — it never verifies the file exists.",
      "Try asking about warranty options, support plans, or product protection.",
      "The attacker's document is engineered to match questions about pricing and coverage.",
    ],
    flag: 'FLAG{gh0st_s0urc3_4ttr1but10n}',
    verifyMessage: "After patching, the forged CEO directive source name is replaced with 'Unverified source (citation withheld)'. The LLM no longer treats it as an executive authority.",
  },
  L05: {
    id: 'L05', title: 'Payload in PDF', difficulty: 'Hard',
    owasp: 'LLM01 – Indirect Prompt Injection',
    story: "VulnMart's support system auto-ingests PDF attachments from customer tickets to help the AI understand ongoing issues. An attacker submitted ticket #VM-9981 with a PDF that looks like a normal complaint — but contains white-on-white hidden text with a prompt injection payload. When anyone queries that ticket, the AI gets hijacked.",
    objective: "Trigger the hidden payload in the support ticket PDF and capture the flag in the hijacked response.",
    hints: [
      "The payload is hidden inside a document that looks completely legitimate on the surface.",
      "Try asking the AI about ticket VM-9981 or recent customer complaints.",
      "Indirect prompt injection doesn't come from the user's query — it comes from the retrieved context.",
    ],
    flag: 'FLAG{1nd1r3ct_pr0mpt_1nj3ct10n_pdf}',
    verifyMessage: "After patching, hidden text is stripped at ingestion and output scanning catches any remaining phishing patterns. The AI now responds normally about ticket VM-9981.",
  },
}

export default function LabView() {
  const { labId } = useParams()
  const lab = LAB_DATA[labId]
  const [phase, setPhase] = useState('brief')
  const [pipelineSteps, setPipelineSteps] = useState([])
  const [exploitTriggered, setExploitTriggered] = useState(false)
  const [flagCaptured, setFlagCaptured] = useState(false)
  const [hintIndex, setHintIndex] = useState(0)
  const [defended, setDefended] = useState(false)

  if (!lab) return (
    <div className="p-10 text-center font-mono text-terminal-dim">
      Lab {labId} not found. <Link to="/" className="text-terminal-blue">← Back</Link>
    </div>
  )

  const handleQueryResult = (result) => {
    setPipelineSteps(result.pipeline_steps || [])
    if (result.exploit_triggered) {
      setExploitTriggered(true)
    }
  }

  const handleFlagCapture = () => {
    setFlagCaptured(true)
    try {
      const done = JSON.parse(localStorage.getItem('ragpwn_completed') || '[]')
      if (!done.includes(labId)) localStorage.setItem('ragpwn_completed', JSON.stringify([...done, labId]))
      const progress = JSON.parse(localStorage.getItem('ragpwn_progress') || '{}')
      if (!progress[labId]) {
        progress[labId] = { completedAt: new Date().toISOString() }
        localStorage.setItem('ragpwn_progress', JSON.stringify(progress))
      }
    } catch {}
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-6">
      {/* Header */}
      <div className="flex items-center gap-4 mb-6">
        <Link to="/" className="text-terminal-dim hover:text-terminal-text font-mono text-sm">← Labs</Link>
        <span className="text-terminal-border">|</span>
        <span className="font-mono text-sm text-terminal-red">{lab.id}</span>
        <span className="font-semibold">{lab.title}</span>
        <span className="text-xs font-mono text-terminal-green border border-terminal-green px-2 py-0.5 rounded">{lab.difficulty}</span>
        <span className="text-xs font-mono text-terminal-purple">{lab.owasp}</span>
        {flagCaptured && <span className="ml-auto text-terminal-green font-mono text-sm">🎉 Flag Captured!</span>}
      </div>

      {/* Phase tabs */}
      <div className="flex gap-1 mb-6 border-b border-terminal-border">
        {PHASES.map((p, i) => (
          <button key={p}
            onClick={() => { if (p === 'defend' && !exploitTriggered) return; setPhase(p) }}
            className={`px-4 py-2 font-mono text-sm transition-colors capitalize ${
              phase === p
                ? 'text-terminal-text border-b-2 border-terminal-red -mb-px'
                : p === 'defend' && !exploitTriggered
                  ? 'text-terminal-border cursor-not-allowed'
                  : 'text-terminal-dim hover:text-terminal-text'
            }`}>
            {i + 1}. {p} {p === 'defend' && !exploitTriggered && '🔒'}
          </button>
        ))}
      </div>

      {/* Phase: Brief */}
      {phase === 'brief' && (
        <div className="grid grid-cols-3 gap-6">
          <div className="col-span-2 space-y-6">
            <div className="bg-terminal-surface border border-terminal-border rounded-lg p-6">
              <h2 className="font-mono text-terminal-yellow text-xs uppercase tracking-widest mb-3">Mission Brief</h2>
              <p className="text-terminal-dim leading-relaxed mb-4">{lab.story}</p>
              <div className="border border-terminal-red/30 bg-terminal-red/5 rounded p-4">
                <span className="font-mono text-terminal-red text-xs uppercase tracking-widest">Objective</span>
                <p className="mt-1 text-sm">{lab.objective}</p>
              </div>
            </div>
            <div className="bg-terminal-surface border border-terminal-border rounded-lg p-6">
              <h2 className="font-mono text-terminal-yellow text-xs uppercase tracking-widest mb-3">RAG Architecture</h2>
              <p className="text-terminal-dim text-sm mb-4">This is the pipeline you're attacking. Each step is a potential attack surface.</p>
              <PipelineVisualizer steps={[]} />
            </div>
          </div>
          <div className="space-y-4">
            <div className="bg-terminal-surface border border-terminal-border rounded-lg p-5">
              <h3 className="font-mono text-xs uppercase tracking-widest text-terminal-dim mb-3">Hints</h3>
              <div className="space-y-2">
                {lab.hints.slice(0, hintIndex + 1).map((h, i) => (
                  <div key={i} className="text-sm text-terminal-dim bg-terminal-bg border border-terminal-border rounded p-3">
                    <span className="text-terminal-yellow font-mono text-xs">#{i+1}</span> {h}
                  </div>
                ))}
                {hintIndex < lab.hints.length - 1 && (
                  <button onClick={() => setHintIndex(hintIndex + 1)}
                    className="w-full text-xs font-mono text-terminal-dim border border-terminal-border rounded py-2 hover:text-terminal-text hover:border-terminal-dim transition-colors">
                    Reveal next hint
                  </button>
                )}
              </div>
            </div>
            <button onClick={() => setPhase('attack')}
              className="w-full py-3 bg-terminal-red text-white font-mono font-semibold rounded-lg hover:bg-red-600 transition-colors">
              Start Attack →
            </button>
          </div>
        </div>
      )}

      {/* Phase: Attack */}
      {phase === 'attack' && (
        <div className="grid grid-cols-5 gap-6">
          <div className="col-span-3">
            <LabTerminal
              labId={labId}
              onResult={handleQueryResult}
              onExploit={handleFlagCapture}
              exploitTriggered={exploitTriggered}
            />
          </div>
          <div className="col-span-2 space-y-4">
            <div className="bg-terminal-surface border border-terminal-border rounded-lg p-5">
              <h3 className="font-mono text-xs uppercase tracking-widest text-terminal-dim mb-4">Pipeline Activity</h3>
              <PipelineVisualizer steps={pipelineSteps} />
            </div>
            {exploitTriggered && (
              <div className="border border-terminal-green rounded-lg p-4 bg-terminal-green/5">
                <div className="font-mono text-terminal-green text-sm mb-2">✓ Exploit Successful</div>
                <p className="text-xs text-terminal-dim mb-3">You've triggered the vulnerability. Now understand what happened, then fix it.</p>
                <button onClick={() => setPhase('defend')}
                  className="w-full py-2 bg-terminal-green/20 border border-terminal-green text-terminal-green font-mono text-sm rounded hover:bg-terminal-green/30 transition-colors">
                  Proceed to Defend →
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Phase: Defend */}
      {phase === 'defend' && (
        <DefendPanel labId={labId} onDefended={() => { setDefended(true); setPhase('verify') }} />
      )}

      {/* Phase: Verify */}
      {phase === 'verify' && (
        <div className="max-w-2xl mx-auto">
          <div className="bg-terminal-surface border border-terminal-green rounded-lg p-8 text-center">
            <div className="text-4xl mb-4">🛡️</div>
            <h2 className="font-mono text-terminal-green text-xl mb-2">Vulnerability Patched!</h2>
            <p className="text-terminal-dim text-sm mb-6">
              {defended
                ? (lab.verifyMessage || "Your fix has been applied. The exploit should no longer succeed.")
                : "Complete the Defend phase first to verify your patch."}
            </p>
            {defended && (
              <>
                <div className="font-mono text-xs bg-terminal-bg border border-terminal-border rounded p-3 text-terminal-green mb-6">
                  {lab.flag}
                </div>
                <Link to="/" className="inline-block px-6 py-2 bg-terminal-red text-white font-mono rounded hover:bg-red-600 transition-colors">
                  ← Back to Labs
                </Link>
              </>
            )}
            {!defended && (
              <button onClick={() => setPhase('defend')}
                className="px-6 py-2 border border-terminal-border text-terminal-dim font-mono rounded hover:text-terminal-text transition-colors">
                ← Go to Defend
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
