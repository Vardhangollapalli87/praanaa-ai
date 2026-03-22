from fastapi import APIRouter
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from services import phi3

router = APIRouter()

class AssessRequest(BaseModel):
    hr: int = 0
    breathing: str = "unknown"
    posture: str = "unknown"
    eyes_closed: bool = False
    fallen: bool = False
    bleeding: str = "unknown"
    responsive: str = "unknown"
    injury_type: str = "unknown"

@router.post("/assess")
def assess(req: AssessRequest):
    result = phi3.get_assessment(req.dict())
    return JSONResponse(result)

@router.get("/status")
def llm_status():
    return phi3.check_status()
