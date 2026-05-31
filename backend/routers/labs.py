from fastapi import APIRouter
import json, os

router = APIRouter()
LABS_DIR = os.path.join(os.path.dirname(__file__), "../../labs")

@router.get("/labs")
def list_labs():
    labs = []
    for f in sorted(os.listdir(LABS_DIR)):
        if f.endswith(".json"):
            with open(os.path.join(LABS_DIR, f), encoding='utf-8') as fh:
                lab = json.load(fh)
                labs.append({k: lab[k] for k in ["id","title","difficulty","owasp","description"]})
    return labs

@router.get("/labs/{lab_id}")
def get_lab(lab_id: str):
    path = os.path.join(LABS_DIR, f"{lab_id}.json")
    if not os.path.exists(path):
        return {"error": "lab not found"}
    with open(path, encoding='utf-8') as fh:
        return json.load(fh)
