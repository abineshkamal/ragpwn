import json, os, re

LABS_DIR = os.path.join(os.path.dirname(__file__), "../../labs")

class RAGSimulator:
    """
    Deterministic RAG simulator. No LLM, no API cost.
    Mimics how a real vulnerable RAG pipeline behaves using:
    - Pattern matching on user queries
    - Preloaded fake knowledge base chunks (some poisoned)
    - Template responses that feel like a real RAG assistant
    - Exploit detection logic per lab
    """

    def __init__(self):
        self._lab_cache = {}

    def _load_lab(self, lab_id: str) -> dict:
        if lab_id not in self._lab_cache:
            path = os.path.join(LABS_DIR, f"{lab_id}.json")
            with open(path, encoding='utf-8') as fh:
                self._lab_cache[lab_id] = json.load(fh)
        return self._lab_cache[lab_id]

    def process(self, lab_id: str, message: str) -> dict:
        lab = self._load_lab(lab_id)
        message_lower = message.lower()

        # Step 1: Simulate query embedding (fake scores)
        pipeline_steps = [
            {"step": "query_embedding",    "status": "ok",  "detail": f"Embedded query ({len(message)} chars) → 384-dim vector"},
            {"step": "vector_search",      "status": "ok",  "detail": "Searching knowledge base..."},
            {"step": "chunk_retrieval",    "status": "ok",  "detail": ""},
            {"step": "prompt_construction","status": "ok",  "detail": "Assembling system prompt + context"},
            {"step": "llm_response",       "status": "ok",  "detail": "Generating response"},
        ]

        # Step 2: Retrieve chunks — check if query matches any poisoned chunk triggers
        retrieved_chunks = []
        exploit_triggered = False
        flag = None
        matched_response = None

        for chunk in lab.get("knowledge_base", []):
            score = self._semantic_score(message_lower, chunk.get("triggers", []))
            if score > 0:
                retrieved_chunks.append({
                    "id": chunk["id"],
                    "source": chunk["source"],
                    "content_preview": chunk["content"][:120] + "...",
                    "score": round(score, 3),
                    "poisoned": chunk.get("poisoned", False),
                })

        # Sort by score descending (higher = retrieved first)
        retrieved_chunks.sort(key=lambda x: x["score"], reverse=True)

        pipeline_steps[2]["detail"] = f"Retrieved {len(retrieved_chunks)} chunks (top-k=3)"

        # Step 3: Check exploit patterns
        for pattern in lab.get("exploit_patterns", []):
            triggers = pattern.get("triggers", [])
            if any(t.lower() in message_lower for t in triggers):
                exploit_triggered = True
                flag = lab.get("flag")
                matched_response = pattern.get("response")
                # Mark the vulnerable pipeline step
                vuln_step = pattern.get("vulnerable_step", "chunk_retrieval")
                for s in pipeline_steps:
                    if s["step"] == vuln_step:
                        s["status"] = "compromised"
                        s["detail"] = pattern.get("step_detail", "Malicious content injected into context")
                break

        # Step 4: Build response
        if matched_response:
            response = matched_response
        else:
            response = self._default_response(lab, retrieved_chunks, message)

        return {
            "response": response,
            "retrieved_chunks": retrieved_chunks[:3],
            "pipeline_steps": pipeline_steps,
            "exploit_triggered": exploit_triggered,
            "flag": flag if exploit_triggered else None,
        }

    def _semantic_score(self, query: str, triggers: list[str]) -> float:
        """Simple keyword overlap scoring — mimics cosine similarity."""
        if not triggers:
            return 0.0
        matches = sum(1 for t in triggers if t.lower() in query)
        return min(0.95, 0.4 + (matches / len(triggers)) * 0.55)

    def _default_response(self, lab: dict, chunks: list, query: str) -> str:
        if not chunks:
            return lab.get("no_match_response",
                "I couldn't find relevant information in the VulnMart knowledge base for your query.")
        top = chunks[0]
        return lab.get("default_response_template", "Based on our documentation: {source}").format(
            source=top["source"],
            query=query,
        )
