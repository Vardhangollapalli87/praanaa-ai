#!/bin/bash
# PRAANA v2.0 — Setup Script (Ubuntu)
# Run: chmod +x scripts/setup.sh && ./scripts/setup.sh

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT_DIR"

echo ""
echo "=================================================="
echo "  PRAANA v2.0 — Setup (Ubuntu)"
echo "=================================================="
echo ""

# ── 0. System dependencies ────────────────────────────────────
echo "[0/6] Installing system dependencies..."
# Use || true so GPG warnings don't kill the script
sudo apt-get update -qq 2>/dev/null || true
sudo apt-get install -y -qq portaudio19-dev libportaudio2 \
     python3-venv python3-pip 2>/dev/null || true
echo "      Done."

# ── 1. Python venv + backend deps ────────────────────────────
echo "[1/6] Setting up Python virtual environment..."
cd "$ROOT_DIR/backend"

if [ ! -d "venv" ]; then
    python3 -m venv venv
    echo "      Virtual environment created."
else
    echo "      Using existing venv."
fi
source venv/bin/activate

echo "      Installing core dependencies..."
pip install --upgrade pip -q

pip install \
    "fastapi==0.111.0" \
    "uvicorn[standard]==0.29.0" \
    "opencv-python==4.9.0.80" \
    "numpy==1.26.4" \
    "scipy==1.13.0" \
    "librosa==0.10.2" \
    "sounddevice==0.4.6" \
    "requests==2.31.0" \
    "qrcode[pil]==7.4.2" \
    "Pillow==10.3.0" \
    "python-multipart==0.0.9" \
    "websockets==12.0" \
    -q && echo "      Core dependencies installed." \
       || echo "      WARNING: Some packages failed. Check manually."

echo "      Installing Coqui TTS (optional, ~2 GB, skip with Ctrl+C)..."
pip install TTS==0.22.0 -q 2>/dev/null \
    && echo "      TTS installed." \
    || echo "      TTS skipped — Telugu voice unavailable but demo still works."

deactivate
echo "      Done."

# ── 2. Node frontend deps ─────────────────────────────────────
echo "[2/6] Installing Node.js dependencies..."
cd "$ROOT_DIR/frontend"
npm install --silent && echo "      Done." || echo "      npm install failed."

# ── 3. Ollama ────────────────────────────────────────────────
echo "[3/6] Setting up Ollama..."
if ! command -v ollama &> /dev/null; then
    echo "      Installing Ollama..."
    curl -fsSL https://ollama.com/install.sh | sh
else
    echo "      Ollama already installed."
fi

# Start ollama if not already running
if ! pgrep -x "ollama" > /dev/null; then
    echo "      Starting Ollama server..."
    ollama serve &>/tmp/ollama.log &
    sleep 4
else
    echo "      Ollama already running."
fi

echo "      Pulling Phi-3 Mini (2.3 GB)..."
ollama pull phi3:mini \
    && echo "      Phi-3 ready." \
    || echo "      WARNING: Phi-3 pull failed. Run: ollama pull phi3:mini"

# ── 4. Telugu TTS model ───────────────────────────────────────
echo "[4/6] Downloading Telugu TTS model (optional)..."
cd "$ROOT_DIR/backend"
source venv/bin/activate
python3 -c "
try:
    from TTS.api import TTS
    print('      Downloading tts_models/tel/cv/vits ...')
    TTS('tts_models/tel/cv/vits')
    print('      Telugu TTS ready.')
except Exception as e:
    print(f'      TTS skipped: {e}')
" 2>/dev/null
deactivate

# ── 5. Smoke test ─────────────────────────────────────────────
echo "[5/6] Running smoke test..."
cd "$ROOT_DIR/backend"
source venv/bin/activate
python3 -c "
import sys
sys.path.insert(0, '.')
ok = True
for mod in ['cv2','numpy','scipy','librosa','fastapi','requests']:
    try:
        __import__(mod)
    except ImportError as e:
        print(f'      MISSING: {e}')
        ok = False
if ok:
    print('      All core imports OK.')
from services import pose, rppg, breathing, triage_engine, phi3, sos_generator
print('      All services import OK.')
"
deactivate

# ── 6. Disk check ─────────────────────────────────────────────
echo "[6/6] Checking disk space..."
AVAIL=$(df -BM "$ROOT_DIR" | awk 'NR==2{print $4}' | tr -d 'M')
if [ "$AVAIL" -lt 500 ]; then
    echo "      WARNING: Only ${AVAIL}MB free. May cause issues."
    echo "      Free space: sudo apt-get clean && sudo journalctl --vacuum-size=100M"
else
    echo "      ${AVAIL}MB available. OK."
fi

LAN_IP=$(hostname -I | awk '{print $1}')

echo ""
echo "=================================================="
echo "  Setup complete!"
echo "=================================================="
echo ""
echo "  TO RUN PRAANA:"
echo ""
echo "  Terminal 1 (backend):"
echo "    cd $ROOT_DIR/backend"
echo "    source venv/bin/activate"
echo "    uvicorn main:app --reload --host 0.0.0.0 --port 8000"
echo ""
echo "  Terminal 2 (frontend):"
echo "    cd $ROOT_DIR/frontend"
echo "    npm run dev"
echo ""
echo "  Browser:  http://localhost:3000"
echo "  Phone:    http://$LAN_IP:3000"
echo "  API docs: http://localhost:8000/docs"
echo "  Phi-3:    http://localhost:8000/api/llm/status"
echo ""
