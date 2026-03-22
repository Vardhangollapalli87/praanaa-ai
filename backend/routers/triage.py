from fastapi import APIRouter
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from services import triage_engine

router = APIRouter()

class TriageRequest(BaseModel):
    hr: int = 75
    breathing: str = "normal"
    posture: str = "standing"
    eyes_closed: bool = False
    fallen: bool = False

@router.post("/assess")
def assess_triage(req: TriageRequest):
    return JSONResponse(triage_engine.classify(req.dict()))

@router.get("/levels")
def get_levels():
    return triage_engine.LEVELS
