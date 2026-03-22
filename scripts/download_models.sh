#!/bin/bash
# PRAANA — Download MediaPipe models for offline use
# Run ONCE with internet. After this, PRAANA works fully offline.

set -e
MODELS_DIR="$HOME/.praana/models"
mkdir -p "$MODELS_DIR"

echo ""
echo "=================================="
echo "  PRAANA — Model Downloader"
echo "=================================="
echo "  Saving to: $MODELS_DIR"
echo ""

POSE_FILE="$MODELS_DIR/pose_landmarker_lite.task"
FACE_FILE="$MODELS_DIR/face_landmarker.task"

POSE_URL="https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task"
FACE_URL="https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/latest/face_landmarker.task"

# Pose model (~5 MB)
if [ -f "$POSE_FILE" ] && [ $(stat -c%s "$POSE_FILE") -gt 1024 ]; then
    echo "[1/2] Pose model already cached ($(du -h $POSE_FILE | cut -f1)). Skipping."
else
    echo "[1/2] Downloading pose_landmarker_lite.task (~5 MB)..."
    wget -q --show-progress -O "$POSE_FILE" "$POSE_URL" \
        && echo "      Done." \
        || { echo "      FAILED. Check internet connection."; exit 1; }
fi

# Face model (~28 MB)  
if [ -f "$FACE_FILE" ] && [ $(stat -c%s "$FACE_FILE") -gt 1024 ]; then
    echo "[2/2] Face model already cached ($(du -h $FACE_FILE | cut -f1)). Skipping."
else
    echo "[2/2] Downloading face_landmarker.task (~28 MB)..."
    wget -q --show-progress -O "$FACE_FILE" "$FACE_URL" \
        && echo "      Done." \
        || { echo "      FAILED. Check internet connection."; exit 1; }
fi

echo ""
echo "=================================="
echo "  Models cached! PRAANA is now"
echo "  ready for full offline use."
echo "=================================="
echo ""
echo "  Pose model: $(du -h $POSE_FILE | cut -f1)"
echo "  Face model: $(du -h $FACE_FILE | cut -f1)"
echo ""
echo "  Now start the backend:"
echo "  cd backend && source venv/bin/activate"
echo "  uvicorn main:app --reload --host 0.0.0.0 --port 8000"
echo ""
