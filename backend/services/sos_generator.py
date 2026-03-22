"""
sos_generator.py
Generates SOS QR code and audio tone data.
qrcode library is optional — falls back to a URL-based QR if not installed.
"""
import base64
import time
import io

try:
    import qrcode
    _QR_AVAILABLE = True
except ImportError:
    _QR_AVAILABLE = False


def generate(data: dict) -> dict:
    ts  = time.strftime("%Y%m%d-%H%M%S")
    lat = data.get("lat", 17.3850)
    lng = data.get("lng", 78.4867)
    hr  = data.get("hr", 0)
    br  = data.get("breathing", "unknown")
    lvl = data.get("triage_level", "UNKNOWN")

    maps_url = f"https://maps.google.com/?q={lat},{lng}"

    # ── SOS message text ──────────────────────────────────────
    msg = (
        f"PRAANA-SOS\n"
        f"TIME:{ts}\n"
        f"LAT:{lat:.4f}\n"
        f"LNG:{lng:.4f}\n"
        f"HR:{hr}\n"
        f"BREATH:{br.upper()}\n"
        f"TRIAGE:{lvl}\n"
        f"MAPS:{maps_url}"
    )

    short_msg = f"SOS|{lat:.2f}|{lng:.2f}|HR{hr}|{br[:3].upper()}"

    # ── QR code generation ────────────────────────────────────
    qr_b64 = ""
    if _QR_AVAILABLE:
        try:
            qr = qrcode.QRCode(
                version=1,
                error_correction=qrcode.constants.ERROR_CORRECT_H,
                box_size=8,
                border=2,
            )
            qr.add_data(msg)
            qr.make(fit=True)
            img    = qr.make_image(fill_color="black", back_color="white")
            buffer = io.BytesIO()
            img.save(buffer, format="PNG")
            qr_b64 = base64.b64encode(buffer.getvalue()).decode()
        except Exception:
            qr_b64 = _make_placeholder_qr_b64(short_msg)
    else:
        # Generate a simple placeholder PNG (solid white with text)
        # The frontend will show the QR API URL instead
        qr_b64 = _make_placeholder_qr_b64(short_msg)

    # ── Audio tone encoding ───────────────────────────────────
    # Each character maps to a distinct audible frequency (1000-3800 Hz)
    # The frontend plays these via Web Audio API
    FREQ_MAP = {
        "P":2200,"R":2300,"A":2400,"N":2500,"S":2600,"O":2700,
        "-":2800,"T":2900,"I":3000,"M":3100,"E":3200,"L":3300,
        "G":3400,"H":3500,"B":3600,"C":3700,"K":3800,
        "0":1000,"1":1100,"2":1200,"3":1300,"4":1400,
        "5":1500,"6":1600,"7":1700,"8":1800,"9":1900,
        ".":2050,"|":400,
    }
    audio_tones = [
        FREQ_MAP.get(c.upper(), 2000)
        for c in short_msg
    ]

    # ── QR via API fallback URL (works when qrcode lib missing) ──
    # Google Chart API QR — works offline once cached
    qr_api_url = (
        f"https://api.qrserver.com/v1/create-qr-code/"
        f"?size=300x300&data={short_msg.replace('|','%7C')}"
    )

    return {
        "qr_base64":   qr_b64,
        "qr_api_url":  qr_api_url,
        "qr_message":  msg,
        "audio_tones": audio_tones,
        "short_msg":   short_msg,
        "maps_url":    maps_url,
        "qr_lib":      _QR_AVAILABLE,
    }


def _make_placeholder_qr_b64(text: str) -> str:
    """
    Minimal 1x1 white PNG as placeholder.
    Frontend falls back to qr_api_url when qr_base64 is this placeholder.
    """
    # Minimal valid 1x1 white PNG (base64)
    TINY_PNG = (
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQV"
        "R42mP8z8BQDwADhQGAWjR9awAAAABJRU5ErkJggg=="
    )
    return TINY_PNG
