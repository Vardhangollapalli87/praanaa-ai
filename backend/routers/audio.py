from fastapi import APIRouter
from fastapi.responses import JSONResponse
from services import breathing

router = APIRouter()

@router.get("/breathing")
def get_breathing():
    return JSONResponse(breathing.get_current_state())

@router.post("/start")
def start_mic():
    breathing.start_listener()
    return {"status": "microphone started"}

@router.post("/stop")
def stop_mic():
    breathing.stop_listener()
    return {"status": "microphone stopped"}
