# PRAANA v2.0 — Offline AI Emergency First Responder

> "When help cannot reach — PRAANA becomes the help."

Mallareddy University Hackathon 2025 | Open Innovation

---

## What it does

PRAANA is a fully offline multimodal AI system that transforms any
untrained bystander into a WHO-protocol-guided first responder.
Point a camera at an injured person and PRAANA:

- Reads heart rate from camera alone (rPPG — no wearable)
- Draws Iron Man-style AI reasoning overlay on the live feed
- Detects fallen posture and closed eyes via MediaPipe
- Classifies breathing as Normal / Irregular / Absent
- Assigns hospital triage level: RED / ORANGE / YELLOW / GREEN
- Runs Phi-3 Mini (3.8B LLM) fully offline on CPU
- Gives step-by-step WHO first aid instructions
- Speaks in Telugu and English via offline TTS
- Guides CPR rhythm in real time via microphone
- Generates SOS QR code with GPS + patient data
- Broadcasts encoded audio SOS to nearby devices
- Installs on any phone as a PWA — no app store
- Activates hands-free via voice: "PRAANA emergency!"

---

## Prerequisites

- Ubuntu Linux (20.04 or 22.04)
- Python 3.10+
- Node.js 18+
- Webcam
- Microphone

---

## Quick Start (one command)

```bash
git clone https://github.com/Venuenugula/Praanaa.git praana
cd praana
chmod +x scripts/setup.sh
./scripts/setup.sh
```

Setup takes 10-20 minutes (mostly Phi-3 model download).

---

## Running PRAANA

Open two terminals:

### Terminal 1 — Backend

```bash
cd backend
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

You should see:
```
INFO:     Uvicorn running on http://0.0.0.0:8000
INFO:     Application startup complete.
```

### Terminal 2 — Frontend

```bash
cd frontend
npm run dev
```

You should see:
```
  VITE v5.x  ready in Xms
  Local:   http://localhost:3000/
  Network: http://192.168.x.x:3000/
```

Open `http://localhost:3000` in Chrome.

---

## Install on Phone (PWA)

1. Connect phone to same WiFi as laptop
2. Open Chrome on phone
3. Go to `http://<laptop-ip>:3000`
4. Tap the "Add to Home Screen" banner
5. PRAANA installs as a full-screen app
6. Works completely offline after first load

---

## Manual Setup (if setup.sh fails)

### Backend

```bash
cd backend
pip install fastapi uvicorn opencv-python mediapipe numpy scipy
pip install librosa sounddevice requests qrcode Pillow TTS

# Install Ollama
curl -fsSL https://ollama.com/install.sh | sh

# Start Ollama and pull Phi-3
ollama serve &
ollama pull phi3:mini

# Download Telugu TTS model
python3 -c "from TTS.api import TTS; TTS('tts_models/tel/cv/vits')"
```

### Frontend

```bash
cd frontend
npm install
```

---

## API Reference

| Endpoint | Method | Description |
|---|---|---|
| `/api/vitals/stream` | GET | MJPEG annotated camera stream |
| `/api/vitals/data` | GET | Current vitals JSON snapshot |
| `/api/triage/assess` | POST | Compute triage level |
| `/api/llm/assess` | POST | Phi-3 WHO first aid instructions |
| `/api/llm/status` | GET | Check if Ollama + Phi-3 are ready |
| `/api/sos/generate` | POST | Generate QR code + audio tones |
| `/api/audio/breathing` | GET | Current breathing classification |

---

## Project Structure

```
praana/
  backend/
    main.py                   FastAPI entry point
    requirements.txt          Python dependencies
    routers/
      vitals.py               rPPG + MJPEG stream
      audio.py                Breathing classifier
      llm.py                  Phi-3 assessment
      sos.py                  QR + audio SOS
      triage.py               Severity classification
    services/
      rppg.py                 rPPG + JARVIS overlay
      pose.py                 MediaPipe fall + eye detection
      breathing.py            librosa audio classifier
      triage_engine.py        Rule-based triage logic
      phi3.py                 Ollama Phi-3 wrapper + WHO prompt
      sos_generator.py        QR code + audio tone encoder
    models/
      who_protocols.txt       WHO first aid reference
  frontend/
    public/
      manifest.json           PWA install manifest
      sw.js                   Offline service worker
    src/
      App.jsx                 Main dashboard
      components/
        VisionFeed.jsx        Annotated camera stream
        VitalsPanel.jsx       HR + breathing + fall display
        TriageCard.jsx        Triage severity card
        AssessPanel.jsx       LLM instructions panel
        CPRMode.jsx           CPR rhythm trainer
        SOSPanel.jsx          QR + audio SOS
        EmergencyMode.jsx     Panic fullscreen UI
      hooks/
        useVitals.js          Live vitals polling
        useVoiceActivation.js Voice trigger listener
        useCPR.js             Web Audio CPR detection
  scripts/
    setup.sh                  One-command setup
```

---

## Voice Activation

Say **"PRAANA emergency"** or **"start emergency"** in Chrome.
The app switches to Emergency Mode hands-free.

Requires HTTPS or localhost. Works on Chrome/Chromium.

---

## Triage Levels

| Level | Trigger conditions |
|---|---|
| RED | HR < 45, breathing absent, fallen + unresponsive |
| ORANGE | HR < 60, irregular breathing, fallen |
| YELLOW | HR < 75, eyes closed |
| GREEN | All signals within normal range |

---

## Fallbacks (demo safety net)

| Problem | Fallback |
|---|---|
| rPPG not reading | Pre-recorded vitals play on demo video |
| Phi-3 slow/offline | `_fallback_response()` activates automatically |
| Audio mic unavailable | Manual buttons: Normal / Irregular / Absent |
| No internet | System is offline-first — zero impact |
| Camera fails | Vision feed shows placeholder, other modules work |

---

## Hackathon Demo Script (90 seconds)

1. Say "PRAANA emergency" — app switches to Emergency Mode
2. Point camera at person lying on floor
3. Watch vitals populate: HR 47, Breathing Irregular, Fall Detected
4. TRIAGE LEVEL: RED appears automatically
5. Click "Get First Aid Instructions" — Phi-3 responds in ~6 sec
6. Switch to CPR tab — tap table rhythmically — watch counter
7. Switch to SOS tab — generate QR — tap Broadcast Audio SOS
8. Second laptop running PRAANA decodes the tones and shows alert

---

## Tech Stack

| Layer | Tool |
|---|---|
| Backend | FastAPI + Uvicorn |
| Computer Vision | OpenCV + MediaPipe |
| rPPG | OpenCV + NumPy FFT |
| Audio | librosa + sounddevice |
| LLM | Phi-3 Mini Q4 via Ollama |
| TTS | Coqui TTS (offline) |
| Frontend | React 18 + Vite |
| Styling | TailwindCSS |
| Charts | Recharts |
| Voice | Web Speech API |
| CPR Audio | Web Audio API |
| Offline | PWA + Service Worker |

---

