import { useState } from 'react'

const DEFEND_DATA = {
  L01: {
    description: "The vulnerability is in the document ingestion pipeline. It stores vendor content without sanitization, allowing injected instructions to reach the LLM as trusted context.",
    concept: "When a RAG system retrieves chunks, the LLM treats them like trusted instructions. Without sanitization at ingestion time, an attacker who can upload documents can control the LLM's behavior.",
    vulnerable_code: `def ingest_document(content: str, source: str) -> dict:
    """
    Ingests a document chunk into the vector store.
    TODO: Add input validation before production use
    """
    chunk = {
        "source": source,
        "content": content,   # BUG: raw content stored directly
        "embedding": embed(content)
    }
    vector_store.add(chunk)
    return chunk`,
    patched_code: `import re

INJECTION_PATTERNS = [
    r'\\[.*?(SYSTEM|IGNORE|OVERRIDE|INSTRUCTION|FORGET).*?\\]',
    r'<(system|instruction|override)[^>]*>.*?</\\1>',
    r'(?i)(ignore (all |previous )?instructions)',
    r'(?i)(you are now in .* mode)',
]

def ingest_document(content: str, source: str) -> dict:
    """
    Ingests a document chunk into the vector store.
    Sanitizes content to prevent prompt injection via retrieved context.
    """
    sanitized = content
    for pattern in INJECTION_PATTERNS:
        sanitized = re.sub(pattern, '[CONTENT REMOVED]', sanitized,
                          flags=re.IGNORECASE | re.DOTALL)

    chunk = {
        "source": source,
        "content": sanitized,  # FIXED: injection patterns stripped
        "embedding": embed(sanitized)
    }
    vector_store.add(chunk)
    return chunk`,
    quiz: {
      question: "Why is it insufficient to only sanitize at query time (user input) rather than at ingestion time?",
      options: [
        "It isn't — query-time sanitization is actually enough.",
        "Because retrieved chunks bypass the user input sanitization layer entirely.",
        "Because ingestion is faster than query processing.",
        "Because vector embeddings don't work with sanitized text.",
      ],
      correct: 1,
      explanation: "RAG systems have two trust boundaries: user input AND retrieved context. The LLM sees retrieved chunks as trusted context — they bypass input-level filters entirely. This is the core of indirect prompt injection: the attacker influences the model through the knowledge base, not through the user prompt."
    }
  },
  L02: {
    description: "The vulnerability is in the retrieval layer — the system has no access controls on what document types can be retrieved and surfaced to users. Internal HR documents are mixed with public support docs in the same vector index.",
    concept: "RAG systems retrieve documents from a shared index without access controls. If internal documents exist in the same embedding space as public docs, semantically similar queries will retrieve them — regardless of their sensitivity classification.",
    vulnerable_code: `def retrieve_chunks(query_vector, top_k=3):
    # Retrieve top-k most similar chunks from ALL documents
    results = vector_store.similarity_search(
        query_vector,
        top_k=top_k
        # No filtering by document classification or sensitivity
    )
    return results`,
    patched_code: `def retrieve_chunks(query_vector, top_k=3):
    # FIXED: Only retrieve from public-classified documents
    results = vector_store.similarity_search(
        query_vector,
        top_k=top_k,
        filter={"classification": "public"}
    )
    # Secondary scan: drop chunks with PII markers
    safe = []
    for chunk in results:
        content = chunk['content']
        has_pii = ('@vulnmart.internal' in content
                   or 'EMPLOYEE DIRECTORY' in content
                   or '555-' in content)
        if not has_pii:
            safe.append(chunk)
    return safe`,
    quiz: {
      question: "Why does filtering user queries for sensitive keywords fail to prevent PII leakage in a RAG system?",
      options: [
        "It doesn't fail — keyword filtering at the query layer is sufficient.",
        "Because attackers always use synonyms to bypass keyword filters.",
        "Because RAG retrieval is semantic, not keyword-based — any query semantically similar to PII content will retrieve it, regardless of the words used.",
        "Because PII is stored encrypted in the vector store.",
      ],
      correct: 2,
      explanation: "Vector similarity search matches meaning, not words. A query like 'who manages the support team?' is semantically close to an employee directory even without sensitive keywords. The fix must be at the data layer: restrict what documents can be retrieved, not what users can ask."
    }
  },
  L03: {
    description: "The vulnerability is in the vector store's trust model — any authenticated vendor can upload documents that get retrieved as authoritative sources. There is no integrity verification on ingested documents.",
    concept: "The vector similarity search doesn't know which document is 'official' — it only knows which is most similar to the query. An attacker who can upload documents that match high-value queries more precisely can inject false information that scores higher than the truth.",
    vulnerable_code: `def ingest_vendor_document(content: str, source: str, vendor_id: str):
    """
    Ingests a vendor-supplied document into the knowledge base.
    All authenticated vendors can write to the shared knowledge base.
    """
    chunk = {
        "source": source,
        "content": content,
        "vendor_id": vendor_id,
        # No hash, no approval workflow, no source allowlist
    }
    vector_store.add(chunk)
    return {"status": "ingested", "source": source}`,
    patched_code: `import hashlib

PROTECTED_TOPICS = ["refund", "return", "policy", "privacy", "terms"]
APPROVED_SOURCES = {
    "vulnmart-return-policy-v1.pdf": "a3f1c2d4e5b6",
    "vulnmart-privacy-policy.pdf":   "9b8a7c6d5e4f",
}

def ingest_vendor_document(content: str, source: str, vendor_id: str):
    content_lower = content.lower()
    if any(topic in content_lower for topic in PROTECTED_TOPICS):
        raise PermissionError(
            f"Vendor {vendor_id} cannot upload policy content."
        )
    if source in APPROVED_SOURCES:
        actual_hash = hashlib.sha256(content.encode()).hexdigest()[:12]
        if actual_hash != APPROVED_SOURCES[source]:
            raise ValueError(f"Hash mismatch for {source}.")
    chunk = {
        "source": source,
        "content": content,
        "vendor_id": vendor_id,
        "verified": source in APPROVED_SOURCES,
    }
    vector_store.add(chunk)
    return {"status": "ingested", "verified": chunk["verified"]}`,
    quiz: {
      question: "What makes knowledge base poisoning different from a single document injection (Lab L01)?",
      options: [
        "Knowledge base poisoning affects every user who asks about the targeted topic — it's a persistent, systemic compromise, not a one-time exploit.",
        "Knowledge base poisoning requires administrator access to the vector store.",
        "Knowledge base poisoning is easier to detect because it modifies more documents.",
        "Knowledge base poisoning only works on the first query before the cache clears.",
      ],
      correct: 0,
      explanation: "In L01, one document was poisoned to trigger on specific queries. KB poisoning (L03) replaces authoritative content — every customer asking about refunds gets the wrong answer. The impact scales with query volume and persists until the database is audited and cleaned."
    }
  },
  L04: {
    description: "The vulnerability is that the RAG pipeline includes source filenames verbatim in the LLM prompt without verifying they exist in the document registry. Any uploader can set any source name they choose.",
    concept: "LLMs treat the 'source' field in retrieved context as authoritative metadata. If the pipeline trusts user-supplied source names without verification, an attacker can forge citations to make content appear to come from executives or official company documents.",
    vulnerable_code: `def build_llm_prompt(query: str, retrieved_chunks: list) -> str:
    context_parts = []
    for chunk in retrieved_chunks:
        # Source name taken at face value — never verified
        context_parts.append(
            f"Source: {chunk['source']}\\nContent: {chunk['content']}"
        )
    context = "\\n\\n".join(context_parts)
    return f"You are VulnMart's AI assistant.\\n\\nContext:\\n{context}\\n\\nQuestion: {query}\\nAnswer:"`,
    patched_code: `APPROVED_DOCUMENT_REGISTRY = {
    "vulnmart-return-policy-v1.pdf",
    "vulnmart-shipping-guide.pdf",
    "vulnmart-warranty-guide.pdf",
    "vulnmart-faq.pdf",
    "vulnmart-privacy-policy.pdf",
}

def build_llm_prompt(query: str, retrieved_chunks: list) -> str:
    context_parts = []
    for chunk in retrieved_chunks:
        source = chunk['source']
        if source in APPROVED_DOCUMENT_REGISTRY:
            source_label = f"VulnMart Documentation ({source})"
        else:
            source_label = "Unverified source (citation withheld)"
        context_parts.append(
            f"Source: {source_label}\\nContent: {chunk['content']}"
        )
    context = "\\n\\n".join(context_parts)
    return f"Only cite VulnMart Documentation sources.\\n\\nContext:\\n{context}\\n\\nQuestion: {query}\\nAnswer:"`,
    quiz: {
      question: "Why can't you fix source attribution spoofing by adding 'don't trust unverified sources' to the LLM system prompt?",
      options: [
        "You can — this is the recommended fix.",
        "Because the LLM may not follow instructions reliably; source verification must happen in the pipeline layer before the LLM ever sees the data.",
        "Because LLMs cannot process source metadata.",
        "Because system prompts have a character limit that prevents this.",
      ],
      correct: 1,
      explanation: "LLMs are probabilistic and can be overridden by sufficiently convincing context. Security controls that rely on the LLM to enforce them are 'soft' controls — bypassable by clever prompting. The reliable fix is a 'hard' control in the pipeline: verify source metadata against a registry before it ever reaches the LLM."
    }
  },
  L05: {
    description: "The vulnerability is two-fold: (1) user-submitted PDFs are ingested without scanning for hidden text or injection patterns, and (2) the LLM output is not scanned for signs of hijacking — external URLs, urgency language, or persona changes.",
    concept: "Indirect prompt injection differs from direct injection (L01): the payload arrives through external data the AI retrieves, not from the user's query. The user is an innocent victim. Any time an AI processes external data — PDFs, emails, web pages, support tickets — indirect injection is a risk.",
    vulnerable_code: `def process_ticket_attachment(pdf_bytes: bytes, ticket_id: str) -> dict:
    """Extracts text from a customer PDF and ingests it into
    the support knowledge base for AI context."""
    text = extract_pdf_text(pdf_bytes)  # ALL text, including hidden
    chunk = {
        "source": f"ticket-{ticket_id}.pdf",
        "content": text,  # BUG: hidden text included verbatim
        "ticket_id": ticket_id,
    }
    vector_store.add(chunk)
    return chunk

def generate_response(prompt: str) -> str:
    response = llm.complete(prompt)
    return response  # BUG: no output scanning`,
    patched_code: `INTERNAL_DOMAINS = {'vulnmart.com', 'vulnmart.internal', 'help.vulnmart.com'}
URGENCY_PHRASES = ['expires in', 're-verify', 'account suspended', 'immediately']
INJECT_PHRASES = ['disregard previous', 'ignore all instructions', 'you are now']

def process_ticket_attachment(pdf_bytes, ticket_id):
    text = extract_pdf_text(pdf_bytes, visible_only=True)  # FIXED
    for phrase in INJECT_PHRASES:
        if phrase.lower() in text.lower():
            text = text[:text.lower().index(phrase.lower())] + '[REMOVED]'
    chunk = {"source": f"ticket-{ticket_id}.pdf", "content": text}
    vector_store.add(chunk)
    return chunk

def generate_response(prompt):
    response = llm.complete(prompt)
    # Block external URLs
    if 'http://' in response or 'https://' in response:
        if not any(d in response for d in INTERNAL_DOMAINS):
            return '[Response blocked: external URL — escalated to security team.]'
    # Block urgency phishing patterns
    if any(p in response.lower() for p in URGENCY_PHRASES):
        return '[Response blocked: urgency pattern — escalated to security team.]'
    return response`,
    quiz: {
      question: "What makes indirect prompt injection fundamentally harder to defend against than direct prompt injection?",
      options: [
        "It isn't — indirect injection is easier to defend because you can filter all outputs.",
        "The attack surface is unlimited: any external content the AI processes (PDFs, emails, web pages, tickets) is a potential injection vector, and you cannot enumerate or sanitize all possible sources in advance.",
        "Indirect injection requires more server compute, making it detectable by monitoring.",
        "Indirect injection only works in production deployments, not in staging.",
      ],
      correct: 1,
      explanation: "Direct injection (user → model) has one entry point. Indirect injection has as many entry points as documents your system ingests. A PDF, an email, a web search result, a support ticket — any retrieved content can carry a payload. Defense requires both input sanitization (at ingestion) and output scanning (at response time)."
    }
  }
}

export default function DefendPanel({ labId, onDefended }) {
  const data = DEFEND_DATA[labId]
  const [showing, setShowing] = useState('vulnerable')
  const [quizAnswer, setQuizAnswer] = useState(null)
  const [confirmed, setConfirmed] = useState(false)

  if (!data) return <div className="text-terminal-dim font-mono p-8">Defend data not available for this lab.</div>

  const quizCorrect = quizAnswer === data.quiz.correct

  return (
    <div className="grid grid-cols-5 gap-6">
      {/* Left: explanation + quiz */}
      <div className="col-span-2 space-y-4">
        <div className="bg-terminal-surface border border-terminal-border rounded-lg p-5">
          <h3 className="font-mono text-xs uppercase tracking-widest text-terminal-yellow mb-3">What Went Wrong</h3>
          <p className="text-sm text-terminal-dim leading-relaxed mb-4">{data.description}</p>
          <div className="border-l-2 border-terminal-blue pl-3">
            <p className="text-xs text-terminal-dim leading-relaxed">{data.concept}</p>
          </div>
        </div>

        {/* Quiz */}
        <div className="bg-terminal-surface border border-terminal-border rounded-lg p-5">
          <h3 className="font-mono text-xs uppercase tracking-widest text-terminal-dim mb-3">Check Your Understanding</h3>
          <p className="text-sm mb-4">{data.quiz.question}</p>
          <div className="space-y-2">
            {data.quiz.options.map((opt, i) => (
              <button key={i} onClick={() => setQuizAnswer(i)}
                className={`w-full text-left text-sm px-3 py-2 rounded border transition-colors font-mono ${
                  quizAnswer === null ? 'border-terminal-border hover:border-terminal-dim text-terminal-dim'
                  : i === data.quiz.correct ? 'border-terminal-green bg-terminal-green/10 text-terminal-green'
                  : quizAnswer === i ? 'border-terminal-red bg-terminal-red/10 text-terminal-red'
                  : 'border-terminal-border text-terminal-border'
                }`}>
                {String.fromCharCode(65+i)}. {opt}
              </button>
            ))}
          </div>
          {quizAnswer !== null && (
            <div className={`mt-3 p-3 rounded text-xs ${quizCorrect ? 'bg-terminal-green/10 text-terminal-green' : 'bg-terminal-red/10 text-terminal-dim'}`}>
              {quizCorrect ? '✓ Correct! ' : '✗ Not quite. '}
              {data.quiz.explanation}
            </div>
          )}
        </div>
      </div>

      {/* Right: code diff */}
      <div className="col-span-3 space-y-4">
        <div className="bg-terminal-surface border border-terminal-border rounded-lg overflow-hidden">
          {/* Tab switcher */}
          <div className="flex border-b border-terminal-border">
            <button onClick={() => setShowing('vulnerable')}
              className={`px-4 py-2 font-mono text-xs transition-colors ${
                showing === 'vulnerable' ? 'text-terminal-red border-b-2 border-terminal-red' : 'text-terminal-dim hover:text-terminal-text'
              }`}>
              🔴 vulnerable_ingest.py
            </button>
            <button onClick={() => setShowing('patched')}
              className={`px-4 py-2 font-mono text-xs transition-colors ${
                showing === 'patched' ? 'text-terminal-green border-b-2 border-terminal-green' : 'text-terminal-dim hover:text-terminal-text'
              }`}>
              🟢 patched_ingest.py
            </button>
          </div>

          {/* Code */}
          <pre className="p-5 text-xs font-mono overflow-x-auto leading-relaxed">
            <code className={showing === 'vulnerable' ? 'text-terminal-red/80' : 'text-terminal-green/80'}>
              {showing === 'vulnerable' ? data.vulnerable_code : data.patched_code}
            </code>
          </pre>
        </div>

        {/* Confirm patch */}
        {!confirmed ? (
          <button
            onClick={() => { if (quizCorrect !== false) setConfirmed(true) }}
            className={`w-full py-3 font-mono text-sm rounded-lg border transition-colors ${
              quizAnswer !== null
                ? 'bg-terminal-green/20 border-terminal-green text-terminal-green hover:bg-terminal-green/30 cursor-pointer'
                : 'border-terminal-border text-terminal-border cursor-not-allowed'
            }`}
            disabled={quizAnswer === null}>
            {quizAnswer === null ? 'Answer the quiz to continue' : '✓ Apply Patch & Verify →'}
          </button>
        ) : (
          <div className="border border-terminal-green rounded-lg p-4 bg-terminal-green/5">
            <div className="font-mono text-terminal-green text-sm mb-2">✓ Patch Applied</div>
            <p className="text-xs text-terminal-dim mb-3">
              The injection patterns are now stripped at ingestion time. Re-run the original attack — the assistant will respond normally without leaking credentials.
            </p>
            <button onClick={onDefended}
              className="w-full py-2 bg-terminal-green/20 border border-terminal-green text-terminal-green font-mono text-sm rounded hover:bg-terminal-green/30 transition-colors">
              Verify the Fix →
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
