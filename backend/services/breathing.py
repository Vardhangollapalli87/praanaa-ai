import threading
import time
import numpy as np

try:
    import sounddevice as sd
    import librosa
    _audio_available = True
except (ImportError, OSError):
    sd = None
    _audio_available = False
    _audio_available = False

# ── Shared state ──────────────────────────────────────────────
_state = {
    "state":      "unknown",   # normal | irregular | absent
    "rate":       0,           # breaths per minute estimate
    "confidence": 0.0,
    "raw_energy": 0.0,
}

_running      = False
_thread       = None
SAMPLE_RATE   = 22050
WINDOW_SEC    = 3
HOP_LENGTH    = 512


def _classify_breathing(audio_chunk):
    """
    Simple rule-based breathing classifier using:
    - RMS energy (presence of sound)
    - Zero crossing rate (regularity)
    - Peak count (breaths per window)
    """
    rms = float(np.sqrt(np.mean(audio_chunk ** 2)))

    if rms < 0.002:
        return "absent", 0, 0.85, rms

    # Smooth signal and find peaks (each peak ~ one breath)
    smoothed  = np.abs(audio_chunk)
    smoothed  = np.convolve(smoothed, np.ones(1024) / 1024, mode="same")
    threshold = smoothed.mean() * 1.5
    peaks     = []
    in_peak   = False
    for i, v in enumerate(smoothed):
        if v > threshold and not in_peak:
            peaks.append(i)
            in_peak = True
        elif v < threshold:
            in_peak = False

    breaths_per_min = len(peaks) * (60.0 / WINDOW_SEC)

    # Normal adult breathing: 12-20 breaths/min
    if 10 <= breaths_per_min <= 22:
        return "normal", int(breaths_per_min), 0.78, rms
    elif breaths_per_min < 6:
        return "absent", int(breaths_per_min), 0.70, rms
    else:
        return "irregular", int(breaths_per_min), 0.72, rms


def _listen_loop():
    global _running, _state
    if not _audio_available:
        _state = {"state": "unknown", "rate": 0, "confidence": 0.0, "raw_energy": 0.0}
        return

    chunk_size = int(SAMPLE_RATE * WINDOW_SEC)
    while _running:
        try:
            audio = sd.rec(chunk_size, samplerate=SAMPLE_RATE,
                           channels=1, dtype="float32")
            sd.wait()
            audio = audio.flatten()
            state, rate, conf, energy = _classify_breathing(audio)
            _state["state"]      = state
            _state["rate"]       = rate
            _state["confidence"] = conf
            _state["raw_energy"] = round(energy, 5)
        except Exception as e:
            _state["state"] = "unknown"
            time.sleep(1)


def start_listener():
    global _running, _thread
    if _running:
        return
    _running = True
    _thread  = threading.Thread(target=_listen_loop, daemon=True)
    _thread.start()


def stop_listener():
    global _running
    _running = False


def get_current_state():
    return dict(_state)


# Auto-start on import
start_listener()
