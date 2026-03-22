"""
pose.py — Production-grade pose + face analysis using MediaPipe Tasks API.

Fall detection algorithm (production-grade):
  Uses 33-keypoint pose skeleton. Fall is determined by multiple geometric
  checks — NOT just face position which is unreliable.

  A person is FALLEN if ANY 2 of these are true:
    1. Torso angle: shoulder-hip vector is more horizontal than vertical
    2. Head height: nose Y is within 30% of hip Y (person is horizontal)
    3. Ankle-shoulder gap: ankles and shoulders at similar Y (lying flat)
    4. Hip height: hips are in lower 70% of frame (very low to ground)

Eye detection:
  Uses FaceLandmarker blendshapes:
    eyeBlinkLeft + eyeBlinkRight > 0.6 = eyes closed
"""

import os
import threading
import time
import numpy as np

try:
    import mediapipe as mp
    import cv2
    _MP_AVAILABLE = True
    BaseOptions        = mp.tasks.BaseOptions
    PoseLandmarker     = mp.tasks.vision.PoseLandmarker
    PoseLandmarkerOpts = mp.tasks.vision.PoseLandmarkerOptions
    FaceLandmarker     = mp.tasks.vision.FaceLandmarker
    FaceLandmarkerOpts = mp.tasks.vision.FaceLandmarkerOptions
    VisionRunningMode  = mp.tasks.vision.RunningMode
    MPImage            = mp.Image
    MPImageFormat      = mp.ImageFormat
    # PoseLandmark removed in mediapipe 0.10.x — using integer indices directly
except ImportError:
    _MP_AVAILABLE = False

from services.model_loader import get_model_path

# ── Pose landmark indices we care about ──────────────────────
NOSE          = 0
LEFT_SHOULDER = 11
RIGHT_SHOULDER = 12
LEFT_HIP      = 23
RIGHT_HIP     = 24
LEFT_KNEE     = 25
RIGHT_KNEE    = 26
LEFT_ANKLE    = 27
RIGHT_ANKLE   = 28

# ── Module-level landmarkers (initialized once) ───────────────
_pose_landmarker = None
_face_landmarker = None
_init_lock       = threading.Lock()
_initialized     = False


def _initialize():
    global _pose_landmarker, _face_landmarker, _initialized
    if _initialized:
        return True
    with _init_lock:
        if _initialized:
            return True
        if not _MP_AVAILABLE:
            print("[PRAANA] MediaPipe not available. Using OpenCV fallback.")
            _initialized = True
            return False
        try:
            pose_model = get_model_path("pose_landmarker")
            face_model = get_model_path("face_landmarker")

            _pose_landmarker = PoseLandmarker.create_from_options(
                PoseLandmarkerOpts(
                    base_options=BaseOptions(model_asset_path=pose_model),
                    running_mode=VisionRunningMode.IMAGE,
                    num_poses=1,
                    min_pose_detection_confidence=0.4,
                    min_pose_presence_confidence=0.4,
                    min_tracking_confidence=0.4,
                )
            )
            _face_landmarker = FaceLandmarker.create_from_options(
                FaceLandmarkerOpts(
                    base_options=BaseOptions(model_asset_path=face_model),
                    running_mode=VisionRunningMode.IMAGE,
                    num_faces=1,
                    min_face_detection_confidence=0.4,
                    min_face_presence_confidence=0.4,
                    min_tracking_confidence=0.4,
                    output_face_blendshapes=True,
                )
            )
            print("[PRAANA] MediaPipe pose + face landmarkers initialized.")
            _initialized = True
            return True
        except Exception as e:
            print(f"[PRAANA] MediaPipe init failed: {e}")
            print("[PRAANA] Falling back to OpenCV Haar cascades.")
            _initialized = True
            return False


def _fall_detection_from_landmarks(landmarks, frame_h, frame_w):
    """
    Production-grade fall detection using 33-point skeleton.
    Returns (fallen: bool, posture: str, confidence: float, debug: dict)
    """
    def lm(idx):
        l = landmarks[idx]
        return np.array([l.x, l.y, l.z if hasattr(l,'z') else 0.0])

    nose       = lm(NOSE)
    l_shoulder = lm(LEFT_SHOULDER)
    r_shoulder = lm(RIGHT_SHOULDER)
    l_hip      = lm(LEFT_HIP)
    r_hip      = lm(RIGHT_HIP)
    l_ankle    = lm(LEFT_ANKLE)
    r_ankle    = lm(RIGHT_ANKLE)

    mid_shoulder = (l_shoulder + r_shoulder) / 2
    mid_hip      = (l_hip + r_hip) / 2
    mid_ankle    = (l_ankle + r_ankle) / 2

    # ── Check 1: Torso angle ─────────────────────────────────
    # Vector from hip to shoulder. If mostly horizontal → fallen.
    torso_vec  = mid_shoulder - mid_hip
    torso_dx   = abs(torso_vec[0])   # horizontal component (X)
    torso_dy   = abs(torso_vec[1])   # vertical component (Y)
    # In normalized coords, Y increases downward
    # Standing: torso_dy >> torso_dx (tall vertical vector)
    # Fallen:   torso_dx >= torso_dy (horizontal vector)
    torso_angle_score = torso_dx / (torso_dy + 1e-6)
    check1 = torso_angle_score > 0.8   # torso more horizontal than vertical

    # ── Check 2: Nose close to hip height ────────────────────
    # Standing: nose Y << hip Y (nose is high up)
    # Fallen: nose Y ≈ hip Y (same vertical level)
    nose_hip_diff = abs(nose[1] - mid_hip[1])
    check2 = nose_hip_diff < 0.20   # nose within 20% of frame height from hips

    # ── Check 3: Ankles and shoulders at similar height ───────
    # Standing: ankles much lower than shoulders
    # Fallen:   ankles and shoulders at similar Y
    ankle_shoulder_diff = abs(mid_ankle[1] - mid_shoulder[1])
    check3 = ankle_shoulder_diff < 0.30

    # ── Check 4: Hip position in lower frame ──────────────────
    # When fallen, hips drop to near ground level
    # Note: Y=0 is top of frame, Y=1 is bottom
    check4 = mid_hip[1] > 0.65   # hips in bottom 35% of frame

    # ── Check 5: Spine length vs width ───────────────────────
    # Standing: person is taller than wide
    # Fallen: person is wider than tall
    body_height = abs(nose[1] - mid_ankle[1])
    body_width  = abs(l_shoulder[0] - r_shoulder[0])  # shoulder width proxy
    check5 = body_width > body_height * 0.7

    # ── Combine: need at least 2 checks to confirm fall ───────
    checks      = [check1, check2, check3, check4, check5]
    true_count  = sum(checks)
    fallen      = true_count >= 2
    confidence  = round(true_count / 5.0, 2)

    # ── Posture classification ────────────────────────────────
    if fallen:
        posture = "fallen"
    elif mid_hip[1] > 0.55 and not check1:
        posture = "sitting"
    else:
        posture = "standing"

    debug = {
        "torso_angle_score":   round(float(torso_angle_score), 3),
        "nose_hip_diff":       round(float(nose_hip_diff), 3),
        "ankle_shoulder_diff": round(float(ankle_shoulder_diff), 3),
        "hip_y":               round(float(mid_hip[1]), 3),
        "checks":              checks,
        "true_count":          true_count,
    }

    return fallen, posture, confidence, debug


def _eye_state_from_blendshapes(blendshapes):
    """
    Uses FaceLandmarker blendshape scores for accurate eye state.
    eyeBlinkLeft + eyeBlinkRight scores > 0.5 = eyes closed.
    """
    if not blendshapes:
        return False, 0.0

    blink_scores = {}
    for bs in blendshapes[0]:
        if "eyeBlink" in bs.category_name:
            blink_scores[bs.category_name] = bs.score

    left_blink  = blink_scores.get("eyeBlinkLeft",  0.0)
    right_blink = blink_scores.get("eyeBlinkRight", 0.0)
    avg_blink   = (left_blink + right_blink) / 2.0

    eyes_closed = avg_blink > 0.45
    return eyes_closed, round(avg_blink, 3)


def _face_box_from_landmarks(face_landmarks, frame_h, frame_w):
    """Extract face bounding box from 478 face landmarks."""
    if not face_landmarks:
        return None
    lms = face_landmarks[0]
    xs  = [int(l.x * frame_w) for l in lms]
    ys  = [int(l.y * frame_h) for l in lms]
    pad = 10
    x   = max(min(xs) - pad, 0)
    y   = max(min(ys) - pad, 0)
    w   = min(max(xs) - min(xs) + pad*2, frame_w - x)
    h   = min(max(ys) - min(ys) + pad*2, frame_h - y)
    return (x, y, w, h)


def _body_box_from_landmarks(pose_landmarks, frame_h, frame_w):
    """Extract body bounding box from pose landmarks."""
    if not pose_landmarks:
        return None
    lms = pose_landmarks[0]
    xs  = [int(l.x * frame_w) for l in lms]
    ys  = [int(l.y * frame_h) for l in lms]
    pad = 15
    x   = max(min(xs) - pad, 0)
    y   = max(min(ys) - pad, 0)
    w   = min(max(xs) - min(xs) + pad*2, frame_w - x)
    h   = min(max(ys) - min(ys) + pad*2, frame_h - y)
    return (x, y, w, h)


# ── OpenCV fallback (when MediaPipe models not downloaded yet) ─
import cv2
_CV2_DATA   = os.path.join(os.path.dirname(cv2.__file__), "data")
_face_cc    = cv2.CascadeClassifier(os.path.join(_CV2_DATA, "haarcascade_frontalface_default.xml"))
_eye_cc     = cv2.CascadeClassifier(os.path.join(_CV2_DATA, "haarcascade_eye.xml"))


def _opencv_fallback(rgb_frame, frame_shape):
    """Haar cascade fallback. Less accurate but works without model files."""
    h, w = frame_shape[:2]
    gray  = cv2.cvtColor(rgb_frame, cv2.COLOR_RGB2GRAY)
    gray  = cv2.equalizeHist(gray)

    result = {
        "face_box": None, "body_box": None,
        "fallen": False, "eyes_closed": False,
        "eye_ratio": 0.0, "posture": "unknown",
        "face_confidence": 0.0, "fall_confidence": 0.0,
        "fall_debug": {}, "blendshape_blink": 0.0,
        "using_mediapipe": False, "breathing": "unknown",
    }

    faces = _face_cc.detectMultiScale(
        gray, 1.1, 5, minSize=(60, 60),
        flags=cv2.CASCADE_SCALE_IMAGE
    )
    if len(faces) > 0:
        fx, fy, fw, fh = sorted(faces, key=lambda f: f[2]*f[3], reverse=True)[0]
        result["face_box"]        = (int(fx), int(fy), int(fw), int(fh))
        result["face_confidence"] = 0.65

        face_roi  = gray[fy:fy+fh, fx:fx+fw]
        upper_roi = face_roi[:fh//2, :]
        eyes      = _eye_cc.detectMultiScale(upper_roi, 1.1, 4, minSize=(15, 15))
        result["eyes_closed"] = len(eyes) == 0
        result["eye_ratio"]   = 0.02 if len(eyes) == 0 else 0.08

        fc_y = fy + fh // 2
        if fc_y > h * 0.60:
            result["fallen"]  = True
            result["posture"] = "fallen"
        elif fc_y > h * 0.40:
            result["posture"] = "sitting"
        else:
            result["posture"] = "standing"

    return result


# ── Public API ────────────────────────────────────────────────
def analyze_frame(rgb_frame, frame_shape):
    """
    Main analysis function. Uses MediaPipe Tasks API if models are cached,
    falls back to OpenCV Haar cascades otherwise.

    Returns standardized dict with all detection results.
    """
    mp_ready = _initialize()

    if not mp_ready or _pose_landmarker is None:
        return _opencv_fallback(rgb_frame, frame_shape)

    h, w = frame_shape[:2]

    result = {
        "face_box":          None,
        "body_box":          None,
        "fallen":            False,
        "eyes_closed":       False,
        "eye_ratio":         0.0,
        "blendshape_blink":  0.0,
        "posture":           "unknown",
        "face_confidence":   0.0,
        "fall_confidence":   0.0,
        "fall_debug":        {},
        "using_mediapipe":   True,
        "breathing":         "unknown",
    }

    try:
        mp_image = MPImage(image_format=MPImageFormat.SRGB, data=rgb_frame)

        # ── Pose detection ────────────────────────────────────
        pose_result = _pose_landmarker.detect(mp_image)

        if pose_result.pose_landmarks:
            lms   = pose_result.pose_landmarks[0]
            fallen, posture, fall_conf, fall_debug = _fall_detection_from_landmarks(
                lms, h, w
            )
            result["fallen"]          = fallen
            result["posture"]         = posture
            result["fall_confidence"] = fall_conf
            result["fall_debug"]      = fall_debug
            result["body_box"]        = _body_box_from_landmarks(
                pose_result.pose_landmarks, h, w
            )

        # ── Face detection + eye state ────────────────────────
        face_result = _face_landmarker.detect(mp_image)

        if face_result.face_landmarks:
            result["face_box"]        = _face_box_from_landmarks(
                face_result.face_landmarks, h, w
            )
            result["face_confidence"] = 0.92

            eyes_closed, blink_score  = _eye_state_from_blendshapes(
                face_result.face_blendshapes
            )
            result["eyes_closed"]      = eyes_closed
            result["blendshape_blink"] = blink_score
            result["eye_ratio"]        = blink_score

    except Exception as e:
        print(f"[PRAANA] Pose/face detection error: {e}")
        return _opencv_fallback(rgb_frame, frame_shape)

    return result


def get_model_status() -> dict:
    """Returns which models are cached and ready."""
    from services.model_loader import models_are_cached
    return {
        "mediapipe_available": _MP_AVAILABLE,
        "models": models_are_cached(),
        "landmarkers_ready": _pose_landmarker is not None,
    }
