"""
model_loader.py
Downloads and caches MediaPipe .task model files locally.
After first download, runs 100% offline forever.
"""
import os
import urllib.request
import hashlib

CACHE_DIR = os.path.join(os.path.expanduser("~"), ".praana", "models")

MODELS = {
    "pose_landmarker": {
        "url": (
            "https://storage.googleapis.com/mediapipe-models/"
            "pose_landmarker/pose_landmarker_lite/float16/latest/"
            "pose_landmarker_lite.task"
        ),
        "filename": "pose_landmarker_lite.task",
        "size_mb": 5,
    },
    "face_landmarker": {
        "url": (
            "https://storage.googleapis.com/mediapipe-models/"
            "face_landmarker/face_landmarker/float16/latest/"
            "face_landmarker.task"
        ),
        "filename": "face_landmarker.task",
        "size_mb": 28,
    },
}


def get_model_path(model_key: str) -> str:
    """
    Returns local path to model file.
    Downloads from Google if not cached yet.
    Raises RuntimeError if download fails and no cache exists.
    """
    os.makedirs(CACHE_DIR, exist_ok=True)
    info     = MODELS[model_key]
    local    = os.path.join(CACHE_DIR, info["filename"])

    if os.path.exists(local) and os.path.getsize(local) > 1024:
        return local  # cached — fully offline

    print(f"[PRAANA] Downloading {info['filename']} (~{info['size_mb']} MB)...")
    print(f"[PRAANA] This is a one-time download. Cached at: {local}")
    try:
        def _progress(count, block, total):
            pct = min(int(count * block * 100 / total), 100)
            print(f"\r  {pct}% ", end="", flush=True)

        urllib.request.urlretrieve(info["url"], local, _progress)
        print()
        print(f"[PRAANA] {info['filename']} cached successfully.")
        return local
    except Exception as e:
        if os.path.exists(local):
            os.remove(local)
        raise RuntimeError(
            f"Cannot download {info['filename']}: {e}\n"
            f"Run with internet once to cache models, then PRAANA works offline."
        )


def models_are_cached() -> dict:
    """Returns status of each model cache."""
    status = {}
    for key, info in MODELS.items():
        local   = os.path.join(CACHE_DIR, info["filename"])
        cached  = os.path.exists(local) and os.path.getsize(local) > 1024
        status[key] = {
            "cached": cached,
            "path":   local if cached else None,
            "size_mb": round(os.path.getsize(local) / 1e6, 1) if cached else 0,
        }
    return status
