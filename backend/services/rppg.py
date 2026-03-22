"""
rppg.py
Production-grade rPPG (Remote PhotoPlethysmoGraphy) heart rate estimation
+ JARVIS-style vision overlay + MJPEG stream generator.

rPPG algorithm:
  CHROM method (Chrominance-based) — more robust than simple green channel:
  1. Collect RGB mean values from forehead ROI per frame
  2. Normalize by dividing by mean (removes lighting changes)
  3. Apply CHROM formula: Xs = 3R - 2G, Ys = 1.5R + G - 1.5B
  4. Bandpass filter 0.75-4 Hz (45-240 BPM range)
  5. FFT → find dominant frequency → multiply by 60 = BPM
"""

import cv2
import numpy as np
import threading
import time
import collections

from services.pose import analyze_frame

# ── Colors (BGR for OpenCV) ───────────────────────────────────
TEAL  = (117, 158, 29)
RED   = (74,  75,  226)
AMBER = (39,  159, 239)
BLUE  = (221, 138, 55)
GRAY  = (80,  96,  80)
WHITE = (220, 220, 220)
FONT  = cv2.FONT_HERSHEY_SIMPLEX

# ── Shared state ──────────────────────────────────────────────
_state = {
    "hr":             0,
    "hr_confidence":  0.0,
    "hr_critical":    False,
    "breathing":      "unknown",
    "face_box":       None,
    "body_box":       None,
    "posture":        "unknown",
    "fallen":         False,
    "fall_confidence":0.0,
    "eyes_closed":    False,
    "blendshape_blink": 0.0,
    "face_confidence":0.0,
    "triage_level":   None,
    "using_mediapipe":False,
}
_state_lock = threading.Lock()

# ── rPPG signal buffers ───────────────────────────────────────
_BUFFER_SECS  = 10
_TARGET_FPS   = 30
_BUFFER_SIZE  = _BUFFER_SECS * _TARGET_FPS   # 300 frames

_r_buf = collections.deque(maxlen=_BUFFER_SIZE)
_g_buf = collections.deque(maxlen=_BUFFER_SIZE)
_b_buf = collections.deque(maxlen=_BUFFER_SIZE)
_fps_times = collections.deque(maxlen=30)   # for actual FPS measurement


def _chrom_rppg(r_buf, g_buf, b_buf, fps=30.0):
    """
    CHROM method for rPPG.
    Returns (heart_rate_bpm, confidence_0_to_1)
    """
    if len(r_buf) < int(fps * 3):  # need at least 3 seconds
        return 0, 0.0

    r = np.array(r_buf, dtype=np.float64)
    g = np.array(g_buf, dtype=np.float64)
    b = np.array(b_buf, dtype=np.float64)

    # Normalize each channel by its mean (removes global lighting changes)
    r_n = r / (r.mean() + 1e-6)
    g_n = g / (g.mean() + 1e-6)
    b_n = b / (b.mean() + 1e-6)

    # CHROM formula
    xs = 3 * r_n - 2 * g_n
    ys = 1.5 * r_n + g_n - 1.5 * b_n

    # Bandpass filter: keep only 0.75–4.0 Hz (45–240 BPM)
    from scipy.signal import butter, filtfilt
    nyq  = fps / 2.0
    low  = 0.75 / nyq
    high = min(4.0 / nyq, 0.99)
    try:
        b_coef, a_coef = butter(3, [low, high], btype="band")
        xs_f = filtfilt(b_coef, a_coef, xs)
        ys_f = filtfilt(b_coef, a_coef, ys)
    except Exception:
        return 0, 0.0

    # Combine: alpha = std(xs_f)/std(ys_f)
    alpha = np.std(xs_f) / (np.std(ys_f) + 1e-6)
    pulse = xs_f - alpha * ys_f

    # FFT on the pulse signal
    n      = len(pulse)
    freqs  = np.fft.rfftfreq(n, d=1.0 / fps)
    fft    = np.abs(np.fft.rfft(pulse * np.hanning(n)))

    # Only look in valid BPM range
    mask   = (freqs >= 0.75) & (freqs <= 4.0)
    if not mask.any():
        return 0, 0.0

    fft_masked   = fft[mask]
    freqs_masked = freqs[mask]
    peak_idx     = np.argmax(fft_masked)
    peak_freq    = freqs_masked[peak_idx]
    peak_power   = fft_masked[peak_idx]

    hr   = int(round(peak_freq * 60))
    # Confidence = how dominant the peak is vs. rest of spectrum
    conf = float(peak_power / (fft_masked.sum() + 1e-6))
    conf = min(conf * 4.0, 0.99)   # scale to 0-1 range

    return hr, round(conf, 2)


def _measure_fps():
    """Returns actual measured FPS from recent frame times."""
    now = time.time()
    _fps_times.append(now)
    if len(_fps_times) < 2:
        return 30.0
    elapsed = _fps_times[-1] - _fps_times[0]
    return len(_fps_times) / (elapsed + 1e-6)


# ── Overlay drawing ───────────────────────────────────────────
def _draw_corner_box(frame, x, y, w, h, color, size=16, thickness=2):
    """Iron Man corner brackets."""
    for (px, py, dx, dy) in [
        (x,   y,   1,  1), (x+w, y,  -1, 1),
        (x, y+h,   1, -1), (x+w, y+h, -1, -1),
    ]:
        cv2.line(frame, (px, py), (px + dx*size, py), color, thickness, cv2.LINE_AA)
        cv2.line(frame, (px, py), (px, py + dy*size), color, thickness, cv2.LINE_AA)


def _draw_hud_bar(frame, w, fps):
    """Top status bar."""
    overlay = frame.copy()
    cv2.rectangle(overlay, (0, 0), (w, 32), (13, 20, 26), -1)
    cv2.addWeighted(overlay, 0.85, frame, 0.15, 0, frame)
    cv2.putText(frame, "PRAANA  VISION  v2.0", (10, 21),
                FONT, 0.45, TEAL, 1, cv2.LINE_AA)
    ts = time.strftime("%H:%M:%S")
    cv2.putText(frame, f"{ts}  {fps:.0f}fps", (w - 130, 21),
                FONT, 0.38, GRAY, 1, cv2.LINE_AA)
    cv2.putText(frame, "OFFLINE", (w - 195, 21),
                FONT, 0.38, TEAL, 1, cv2.LINE_AA)


def _draw_signal_panel(frame, analysis, frame_w):
    """Right-side live signal readout."""
    hr   = analysis.get("hr", 0)
    brt  = analysis.get("breathing", "unknown")
    posture = analysis.get("posture", "unknown")
    fallen  = analysis.get("fallen", False)
    eyes_cl = analysis.get("eyes_closed", False)

    def sig_color(ok):
        return TEAL if ok else RED

    signals = [
        ("HEART RATE",    f"{hr} BPM" if hr > 0 else "-- BPM",
         sig_color(hr > 0 and not analysis.get("hr_critical"))),
        ("BREATHING",     brt.upper(),
         sig_color(brt == "normal")),
        ("POSTURE",       posture.upper(),
         sig_color(not fallen)),
        ("CONSCIOUSNESS", "UNRESPONSIVE" if eyes_cl else "RESPONSIVE",
         sig_color(not eyes_cl)),
    ]

    x = frame_w - 182
    for i, (label, val, color) in enumerate(signals):
        y = 48 + i * 40
        cv2.rectangle(frame, (x - 6, y - 18), (x + 176, y + 20),
                      (13, 20, 26), -1)
        cv2.putText(frame, label, (x, y - 5),
                    FONT, 0.28, (50, 80, 50), 1, cv2.LINE_AA)
        cv2.putText(frame, val, (x, y + 13),
                    FONT, 0.42, color, 1, cv2.LINE_AA)


def _draw_reasoning_trail(frame, analysis, frame_h):
    """Bottom-left AI reasoning output."""
    fd = analysis.get("fall_debug", {})
    lines = [
        f"torso_angle={fd.get('torso_angle_score',0):.2f}  "
        f"nose_hip_diff={fd.get('nose_hip_diff',0):.2f}  "
        f"fall_checks={fd.get('true_count',0)}/5",
        f"blink={analysis.get('blendshape_blink',0):.2f}  "
        f"eyes_closed={analysis.get('eyes_closed',False)}  "
        f"mediapipe={analysis.get('using_mediapipe',False)}",
        f"hr_conf={analysis.get('hr_confidence',0):.2f}  "
        f"fall_conf={analysis.get('fall_confidence',0):.2f}  "
        f"posture={analysis.get('posture','?')}",
    ]
    for i, line in enumerate(lines):
        cv2.putText(frame, line, (8, frame_h - 70 + i * 18),
                    FONT, 0.27, (40, 70, 40), 1, cv2.LINE_AA)


def _draw_triage_banner(frame, level, frame_h, frame_w):
    """Full-width triage color banner at bottom."""
    color_map = {
        "RED":    (74, 75, 226),
        "ORANGE": (48, 90, 215),
        "YELLOW": (39, 159, 239),
        "GREEN":  (117, 158, 29),
    }
    color = color_map.get(level, WHITE)
    overlay = frame.copy()
    cv2.rectangle(overlay, (0, frame_h - 46), (frame_w, frame_h),
                  (13, 20, 26), -1)
    cv2.addWeighted(overlay, 0.92, frame, 0.08, 0, frame)
    label    = f"TRIAGE LEVEL: {level}"
    tw       = cv2.getTextSize(label, FONT, 0.65, 2)[0][0]
    cv2.putText(frame, label, ((frame_w - tw) // 2, frame_h - 16),
                FONT, 0.65, color, 2, cv2.LINE_AA)


def draw_overlay(frame, analysis):
    """Draw full JARVIS overlay on frame. Returns annotated frame."""
    fh, fw = frame.shape[:2]
    fps    = _measure_fps()

    _draw_hud_bar(frame, fw, fps)

    # ── Face box ──────────────────────────────────────────────
    fb = analysis.get("face_box")
    if fb:
        x, y, w, h = fb
        eyes_closed = analysis.get("eyes_closed", False)
        face_color  = RED if eyes_closed else TEAL
        face_label  = "[ EYES: CLOSED ]" if eyes_closed else "[ FACE DETECTED ]"
        _draw_corner_box(frame, x, y, w, h, face_color)
        cv2.putText(frame, face_label, (x, y - 9),
                    FONT, 0.37, face_color, 1, cv2.LINE_AA)

        # rPPG forehead ROI box (amber)
        rx = x + w // 4
        ry = y
        rw = w // 2
        rh = h // 5
        cv2.rectangle(frame, (rx, ry), (rx + rw, ry + rh), AMBER, 1)
        hr   = analysis.get("hr", 0)
        conf = int(analysis.get("hr_confidence", 0) * 100)
        cv2.putText(frame, f"rPPG  HR ~{hr} BPM  ({conf}%)",
                    (rx, ry - 6), FONT, 0.31, AMBER, 1, cv2.LINE_AA)

    # ── Body box ──────────────────────────────────────────────
    bb = analysis.get("body_box")
    if bb:
        bx, by, bw, bh = bb
        fallen    = analysis.get("fallen", False)
        fall_conf = analysis.get("fall_confidence", 0)
        body_color = RED if fallen else BLUE
        _draw_corner_box(frame, bx, by, bw, bh, body_color, size=12)
        posture    = analysis.get("posture", "unknown").upper()
        fall_str   = f"[ POSTURE: {posture}  conf={fall_conf:.0%} ]"
        cv2.putText(frame, fall_str, (bx, by + bh + 16),
                    FONT, 0.36, body_color, 1, cv2.LINE_AA)

    # ── Signal panel ──────────────────────────────────────────
    _draw_signal_panel(frame, analysis, fw)

    # ── AI reasoning trail ────────────────────────────────────
    _draw_reasoning_trail(frame, analysis, fh)

    # ── Triage banner ─────────────────────────────────────────
    triage = analysis.get("triage_level")
    if triage:
        _draw_triage_banner(frame, triage, fh, fw)

    return frame


def _quick_triage(hr, pose_data, breathing="unknown"):
    """Fast triage without calling LLM — for live overlay only."""
    fallen      = pose_data.get("fallen", False)
    eyes_closed = pose_data.get("eyes_closed", False)

    if breathing == "absent":
        return "RED"
    if (hr > 0 and hr < 45) or (fallen and eyes_closed):
        return "RED"
    if (hr > 0 and hr < 60) or breathing == "irregular" or fallen:
        return "ORANGE"
    if (hr > 0 and hr < 75) or eyes_closed:
        return "YELLOW"
    if hr >= 75:
        return "GREEN"
    return None


def generate_frames():
    """
    Production MJPEG frame generator.
    Runs pose/face analysis every frame.
    rPPG HR updated using CHROM method on rolling buffer.
    """
    from services.breathing import get_current_state as get_breathing

    cap = cv2.VideoCapture(0, cv2.CAP_V4L2)  # explicitly use V4L2 backend
    cap.set(cv2.CAP_PROP_FRAME_WIDTH,  640)
    cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)
    cap.set(cv2.CAP_PROP_FPS, 30)
    cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)   # reduce latency

    if not cap.isOpened():
        # Yield placeholder frames if no camera
        while True:
            ph = np.zeros((480, 640, 3), dtype=np.uint8)
            cv2.putText(ph, "NO CAMERA DETECTED", (140, 240),
                        FONT, 0.8, TEAL, 2, cv2.LINE_AA)
            cv2.putText(ph, "Connect webcam and restart backend", (100, 280),
                        FONT, 0.5, GRAY, 1, cv2.LINE_AA)
            _, buf = cv2.imencode(".jpg", ph, [cv2.IMWRITE_JPEG_QUALITY, 80])
            yield (b"--frame\r\nContent-Type: image/jpeg\r\n\r\n"
                   + buf.tobytes() + b"\r\n")
            time.sleep(0.5)
        return

    frame_count   = 0
    hr_cache      = 0
    conf_cache    = 0.0
    hr_update_interval = 30   # recalculate HR every 30 frames (~1 sec)

    while True:
        ret, frame = cap.read()
        if not ret:
            time.sleep(0.033)
            continue

        rgb  = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        fh, fw = frame.shape[:2]

        # ── Pose + face analysis (every frame) ───────────────
        pose_data = analyze_frame(rgb, frame.shape)

        # ── rPPG: collect pixel values every frame ────────────
        fb = pose_data.get("face_box")
        if fb:
            x, y, w, h = fb
            # Forehead ROI: top quarter, middle half horizontally
            rx  = max(x + w // 4, 0)
            ry  = max(y, 0)
            rw  = max(w // 2, 1)
            rh  = max(h // 5, 1)
            roi = frame[ry:ry+rh, rx:rx+rw]
            if roi.size > 0:
                means = roi.mean(axis=(0, 1))   # [B, G, R] in OpenCV
                _b_buf.append(means[0])
                _g_buf.append(means[1])
                _r_buf.append(means[2])

        # ── Recalculate HR every N frames ────────────────────
        if frame_count % hr_update_interval == 0 and len(_r_buf) > 90:
            fps_measured = _measure_fps()
            hr_cache, conf_cache = _chrom_rppg(
                list(_r_buf), list(_g_buf), list(_b_buf),
                fps=max(fps_measured, 10.0)
            )

        # ── Get breathing state ───────────────────────────────
        breathing_state = get_breathing().get("state", "unknown")

        # ── Build full analysis dict ──────────────────────────
        analysis = {
            **pose_data,
            "hr":            hr_cache,
            "hr_confidence": conf_cache,
            "hr_critical":   hr_cache > 0 and (hr_cache < 50 or hr_cache > 130),
            "breathing":     breathing_state,
            "triage_level":  _quick_triage(hr_cache, pose_data, breathing_state),
        }

        # ── Update shared state (thread-safe) ─────────────────
        with _state_lock:
            _state.update(analysis)

        # ── Draw overlay ──────────────────────────────────────
        annotated = draw_overlay(frame.copy(), analysis)

        # ── Encode + yield MJPEG ──────────────────────────────
        _, buf = cv2.imencode(
            ".jpg", annotated,
            [cv2.IMWRITE_JPEG_QUALITY, 78]
        )
        yield (
            b"--frame\r\n"
            b"Content-Type: image/jpeg\r\n\r\n"
            + buf.tobytes()
            + b"\r\n"
        )

        frame_count += 1

    cap.release()


def get_current_analysis() -> dict:
    with _state_lock:
        return dict(_state)
