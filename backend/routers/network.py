from fastapi import APIRouter
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from services import network as net_svc

router = APIRouter()


@router.get("/status")
def get_status():
    return JSONResponse(net_svc.get_status())


class HotspotRequest(BaseModel):
    ssid:     str = "PRAANA-DEMO"
    password: str = "praana2025"


@router.post("/hotspot/start")
def start_hotspot(req: HotspotRequest):
    result = net_svc.start_hotspot(req.ssid, req.password)
    return JSONResponse(result)


@router.post("/hotspot/stop")
def stop_hotspot():
    result = net_svc.stop_hotspot()
    return JSONResponse(result)


@router.get("/qr")
def get_qr():
    status = net_svc.get_status()
    return JSONResponse({
        "qr_base64": status["qr_base64"],
        "url":       status["frontend_url"],
    })
