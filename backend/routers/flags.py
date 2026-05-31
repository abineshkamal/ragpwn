from fastapi import APIRouter
from pydantic import BaseModel
import json, os

router = APIRouter()
LABS_DIR = os.path.join(os.path.dirname(__file__), "../../labs")

class FlagSubmit(BaseModel):
    lab_id: str
    flag: str

@router.post("/flags/submit")
def submit_flag(req: FlagSubmit):
    path = os.path.join(LABS_DIR, f"{req.lab_id}.json")
    if not os.path.exists(path):
        return {"correct": False, "message": "Lab not found"}
    with open(path, encoding='utf-8') as fh:
        lab = json.load(fh)
    correct = lab.get("flag") == req.flag.strip()
    return {
        "correct": correct,
        "message": "🎉 Correct! Flag captured." if correct else "❌ Wrong flag. Keep trying."
    }
