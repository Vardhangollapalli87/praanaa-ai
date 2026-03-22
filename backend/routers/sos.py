from fastapi import APIRouter
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from services import sos_generator

router = APIRouter()

class SOSRequest(BaseModel):
    hr: int = 0
    breathing: str = "unknown"
    triage_level: str = "UNKNOWN"
    lat: float = 17.3850
    lng: float = 78.4867

@router.post("/generate")
def generate_sos(req: SOSRequest):
    result = sos_generator.generate(req.dict())
    return JSONResponse(result)
