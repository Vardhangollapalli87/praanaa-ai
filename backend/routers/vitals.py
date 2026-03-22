from fastapi import APIRouter
from fastapi.responses import StreamingResponse, JSONResponse
from services import rppg, pose
import json, numpy as np

class NumpyEncoder(json.JSONEncoder):
    def default(self, obj):
        if isinstance(obj, np.bool_): return bool(obj)
        if isinstance(obj, np.integer): return int(obj)
        if isinstance(obj, np.floating): return float(obj)
        if isinstance(obj, np.ndarray): return obj.tolist()
        return super().default(obj)

router = APIRouter()

# ── Live annotated camera stream ──────────────────────────────
@router.get("/stream")
def video_stream():
    return StreamingResponse(
        rppg.generate_frames(),
        media_type="multipart/x-mixed-replace; boundary=frame"
    )

# ── Current vitals snapshot ───────────────────────────────────
@router.get("/data")
def get_vitals():
    data = rppg.get_current_analysis()
    return JSONResponse(json.loads(json.dumps(data, cls=NumpyEncoder)))

from services.pose import get_model_status

@router.get("/models")
def model_status():
    return get_model_status()
