from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routers import vitals, audio, llm, sos, triage, network

app = FastAPI(title="PRAANA", version="2.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(vitals.router,   prefix="/api/vitals",   tags=["Vitals"])
app.include_router(audio.router,    prefix="/api/audio",    tags=["Audio"])
app.include_router(llm.router,      prefix="/api/llm",      tags=["LLM"])
app.include_router(sos.router,      prefix="/api/sos",      tags=["SOS"])
app.include_router(triage.router,   prefix="/api/triage",   tags=["Triage"])
app.include_router(network.router,  prefix="/api/network",  tags=["Network"])

@app.on_event("startup")
async def startup():
    from services.network import initialize
    initialize(frontend_port=3000, backend_port=8000)

@app.get("/")
def root():
    return {"status": "PRAANA ONLINE", "version": "2.0"}

@app.get("/health")
def health():
    return {"status": "ok"}
