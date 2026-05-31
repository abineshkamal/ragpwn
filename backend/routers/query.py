from fastapi import APIRouter
from pydantic import BaseModel
from simulator.engine import RAGSimulator

router = APIRouter()
simulator = RAGSimulator()

class QueryRequest(BaseModel):
    lab_id: str
    message: str
    session_id: str = "default"

class QueryResponse(BaseModel):
    response: str
    retrieved_chunks: list
    pipeline_steps: list
    exploit_triggered: bool
    flag: str | None = None

@router.post("/query", response_model=QueryResponse)
def query_rag(req: QueryRequest):
    result = simulator.process(req.lab_id, req.message)
    return QueryResponse(**result)
