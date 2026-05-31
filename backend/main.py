from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routers import query, labs, flags

app = FastAPI(title="RAGpwn Simulator", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(query.router, prefix="/api")
app.include_router(labs.router, prefix="/api")
app.include_router(flags.router, prefix="/api")

@app.get("/health")
def health():
    return {"status": "ok", "service": "ragpwn-simulator"}
