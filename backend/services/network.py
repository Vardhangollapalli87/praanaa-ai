"""
network.py
Handles all network detection, hotspot management, and QR generation.
Provides clean status to frontend via /api/network endpoints.
"""
import socket
import subprocess
import threading
import time
import os
import base64
import io

try:
    import psutil
    _PSUTIL = True
except ImportError:
    _PSUTIL = False

try:
    import qrcode
    _QR = True
except ImportError:
    _QR = False

# ── State ─────────────────────────────────────────────────────
_state = {
    "lan_ip":        None,
    "hotspot_ip":    None,
    "hotspot_active": False,
    "hotspot_ssid":  "PRAANA-DEMO",
    "hotspot_pass":  "praana2025",
    "frontend_port": 3000,
    "backend_port":  8000,
    "qr_base64":     None,
    "access_url":    None,
}
_lock = threading.Lock()


# ── IP Detection ──────────────────────────────────────────────
def _get_best_ip() -> str:
    """Get the best outward-facing LAN IP."""
    # Try connecting to a public address (doesn't actually send traffic)
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        if not ip.startswith("127."):
            return ip
    except Exception:
        pass

    # Fallback: enumerate interfaces
    if _PSUTIL:
        import psutil as ps
        addrs = ps.net_if_addrs()
        stats = ps.net_if_stats()
        for iface in ["wlan0", "wlp2s0", "wlp3s0", "eth0", "enp0s3"]:
            if iface in addrs and iface in stats and stats[iface].isup:
                for addr in addrs[iface]:
                    if addr.family == socket.AF_INET:
                        return addr.address

        # Any non-loopback IPv4
        for iface, addr_list in addrs.items():
            for addr in addr_list:
                if (addr.family == socket.AF_INET
                        and not addr.address.startswith("127.")):
                    return addr.address

    # Last resort: hostname
    try:
        return socket.gethostbyname(socket.gethostname())
    except Exception:
        return "127.0.0.1"


def _detect_hotspot_ip() -> str | None:
    """
    Check if a NetworkManager hotspot is active.
    Hotspot IPs are typically in 10.42.0.x range on Ubuntu.
    """
    if _PSUTIL:
        import psutil as ps
        addrs = ps.net_if_addrs()
        for iface, addr_list in addrs.items():
            for addr in addr_list:
                if (addr.family == socket.AF_INET
                        and addr.address.startswith("10.42.")):
                    return addr.address
    return None


# ── QR Code ───────────────────────────────────────────────────
def _make_qr_b64(url: str) -> str:
    """Generate QR code PNG as base64 string."""
    if not _QR:
        return ""
    try:
        qr = qrcode.QRCode(
            version=1,
            error_correction=qrcode.constants.ERROR_CORRECT_H,
            box_size=8,
            border=2,
        )
        qr.add_data(url)
        qr.make(fit=True)
        img    = qr.make_image(fill_color="#1d9e75", back_color="#060d18")
        buf    = io.BytesIO()
        img.save(buf, format="PNG")
        return base64.b64encode(buf.getvalue()).decode()
    except Exception as e:
        print(f"[PRAANA] QR generation failed: {e}")
        return ""


def _print_terminal_qr(url: str):
    """Print ASCII QR code to terminal on startup."""
    if not _QR:
        print(f"\n[PRAANA] Access URL: {url}\n")
        return
    try:
        qr = qrcode.QRCode(border=1)
        qr.add_data(url)
        qr.make(fit=True)
        print("\n" + "="*50)
        print(f"  PRAANA — Scan to open on any device")
        print("="*50)
        qr.print_ascii(invert=True)
        print(f"  Or open: {url}")
        print("="*50 + "\n")
    except Exception:
        print(f"\n[PRAANA] Open: {url}\n")


# ── Hotspot Management ────────────────────────────────────────
def _nmcli_available() -> bool:
    try:
        subprocess.run(["nmcli", "--version"],
                       capture_output=True, timeout=3)
        return True
    except (FileNotFoundError, subprocess.TimeoutExpired):
        return False


def start_hotspot(ssid: str = "PRAANA-DEMO",
                  password: str = "praana2025") -> dict:
    """
    Start a WiFi hotspot using NetworkManager.
    Returns status dict.
    """
    if not _nmcli_available():
        return {"success": False,
                "error": "nmcli not available. Install network-manager."}

    # Find wireless interface
    iface = _get_wifi_iface()
    if not iface:
        return {"success": False,
                "error": "No wireless interface found."}

    try:
        result = subprocess.run([
            "nmcli", "device", "wifi", "hotspot",
            "ifname", iface,
            "ssid",   ssid,
            "password", password,
            "band",   "bg",
        ], capture_output=True, text=True, timeout=15)

        if result.returncode == 0:
            time.sleep(2)   # wait for IP to be assigned
            hotspot_ip = _detect_hotspot_ip() or "10.42.0.1"
            with _lock:
                _state["hotspot_active"] = True
                _state["hotspot_ssid"]   = ssid
                _state["hotspot_pass"]   = password
                _state["hotspot_ip"]     = hotspot_ip
            _refresh_access_url()
            return {"success": True, "ip": hotspot_ip,
                    "ssid": ssid, "password": password}
        else:
            return {"success": False, "error": result.stderr.strip()}
    except subprocess.TimeoutExpired:
        return {"success": False, "error": "Hotspot command timed out."}
    except Exception as e:
        return {"success": False, "error": str(e)}


def stop_hotspot() -> dict:
    """Stop the active hotspot."""
    if not _nmcli_available():
        return {"success": False, "error": "nmcli not available."}
    try:
        iface = _get_wifi_iface()
        subprocess.run(
            ["nmcli", "device", "disconnect", iface or "wlan0"],
            capture_output=True, timeout=10
        )
        with _lock:
            _state["hotspot_active"] = False
            _state["hotspot_ip"]     = None
        _refresh_access_url()
        return {"success": True}
    except Exception as e:
        return {"success": False, "error": str(e)}


def _get_wifi_iface() -> str | None:
    """Detect the wireless network interface name."""
    candidates = ["wlan0", "wlp2s0", "wlp3s0", "wlp4s0",
                  "wlp0s20f3", "wlo1", "wifi0"]
    if _PSUTIL:
        import psutil as ps
        for iface in ps.net_if_addrs():
            if any(iface.startswith(c[:4]) for c in candidates):
                return iface
    for c in candidates:
        if os.path.exists(f"/sys/class/net/{c}"):
            return c
    return None


# ── Refresh / Startup ─────────────────────────────────────────
def _refresh_access_url():
    """Recompute the best access URL and regenerate QR."""
    with _lock:
        hotspot_ip = _state["hotspot_ip"]
        lan_ip     = _state["lan_ip"]
        port       = _state["frontend_port"]

    # Prefer hotspot IP (we control that network)
    best_ip  = hotspot_ip if hotspot_ip else lan_ip or "127.0.0.1"
    url      = f"http://{best_ip}:{port}"
    qr_b64   = _make_qr_b64(url)

    with _lock:
        _state["access_url"] = url
        _state["qr_base64"]  = qr_b64

    return url


def initialize(frontend_port: int = 3000, backend_port: int = 8000):
    """Call once on backend startup."""
    lan_ip     = _get_best_ip()
    hotspot_ip = _detect_hotspot_ip()

    with _lock:
        _state["lan_ip"]        = lan_ip
        _state["hotspot_ip"]    = hotspot_ip
        _state["hotspot_active"] = hotspot_ip is not None
        _state["frontend_port"] = frontend_port
        _state["backend_port"]  = backend_port

    url = _refresh_access_url()
    _print_terminal_qr(url)


def get_status() -> dict:
    """Return full network status for frontend."""
    with _lock:
        s = dict(_state)

    iface      = _get_wifi_iface()
    nmcli_ok   = _nmcli_available()

    return {
        "lan_ip":          s["lan_ip"],
        "hotspot_ip":      s["hotspot_ip"],
        "hotspot_active":  s["hotspot_active"],
        "hotspot_ssid":    s["hotspot_ssid"],
        "hotspot_password": s["hotspot_pass"],
        "frontend_url":    s["access_url"],
        "backend_url":     f"http://{s['lan_ip']}:{s['backend_port']}",
        "qr_base64":       s["qr_base64"],
        "qr_available":    _QR,
        "wifi_iface":      iface,
        "hotspot_capable": nmcli_ok and iface is not None,
        "frontend_port":   s["frontend_port"],
        "backend_port":    s["backend_port"],
    }
