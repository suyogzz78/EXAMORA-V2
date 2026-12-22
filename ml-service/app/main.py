"""Stateless face service: detection, ArcFace embeddings, 1:1 matching, head pose.

Node owns all data and policy; this service only turns images into signals.
"""
import base64
import binascii
import hmac
import os

import cv2
import numpy as np
from fastapi import Depends, FastAPI, Header, HTTPException
from insightface.app import FaceAnalysis
from pydantic import BaseModel, Field

from app.pose import pose_from_kps

TOKEN = os.environ["ML_INTERNAL_TOKEN"]
# Cosine similarity cutoff for buffalo_l (w600k_r50): genuine webcam pairs sit ~0.5-0.8, impostors < 0.2.
MATCH_THRESHOLD = float(os.getenv("MATCH_THRESHOLD", "0.35"))
MIN_DET_SCORE = float(os.getenv("MIN_DET_SCORE", "0.6"))
MIN_FACE_PX = 60
MAX_IMAGE_BYTES = 2_000_000

# buffalo_s (MobileFaceNet) fits small hosts like a 512 MB free tier, at lower accuracy than buffalo_l.
MODEL_NAME = os.getenv("MODEL_NAME", "buffalo_l")
DET_SIZE = int(os.getenv("DET_SIZE", "640"))
# "kps" skips the 3D-landmark model (the biggest one) and estimates pose from the 5 detector keypoints.
POSE_FROM_KPS = os.getenv("POSE_SOURCE", "landmarks") == "kps"

face_app = FaceAnalysis(
    name=MODEL_NAME,
    root=os.getenv("MODEL_ROOT", "/models"),
    allowed_modules=["detection", "recognition"] + ([] if POSE_FROM_KPS else ["landmark_3d_68"]),
    providers=["CPUExecutionProvider"],
)
face_app.prepare(ctx_id=-1, det_size=(DET_SIZE, DET_SIZE))

app = FastAPI(title="Examora ML", docs_url=None, redoc_url=None)


def require_token(x_internal_token: str = Header(default="")):
    if not hmac.compare_digest(x_internal_token, TOKEN):
        raise HTTPException(401, "Invalid internal token")


def decode_image(data: str) -> np.ndarray:
    if data.startswith("data:"):
        data = data.split(",", 1)[-1]
    try:
        raw = base64.b64decode(data, validate=True)
    except (binascii.Error, ValueError):
        raise HTTPException(400, "Image is not valid base64")
    if len(raw) > MAX_IMAGE_BYTES:
        raise HTTPException(413, "Image too large")
    img = cv2.imdecode(np.frombuffer(raw, np.uint8), cv2.IMREAD_COLOR)
    if img is None:
        raise HTTPException(400, "Image could not be decoded")
    return img


def detect(img: np.ndarray):
    faces = [f for f in face_app.get(img) if f.det_score >= MIN_DET_SCORE]
    if POSE_FROM_KPS:
        for f in faces:
            f["pose"] = pose_from_kps(f.kps, img.shape[1], img.shape[0])
    # Largest face first: that's the person sitting at the camera.
    return sorted(faces, key=lambda f: (f.bbox[2] - f.bbox[0]) * (f.bbox[3] - f.bbox[1]), reverse=True)


def pose(face) -> dict:
    pitch, yaw, roll = (float(v) for v in face.pose)
    return {"pitch": round(pitch, 1), "yaw": round(yaw, 1), "roll": round(roll, 1)}


class ImageIn(BaseModel):
    image: str = Field(max_length=MAX_IMAGE_BYTES * 2)


class AnalyzeIn(ImageIn):
    references: list[list[float]] = Field(default_factory=list, max_length=10)


@app.get("/health")
def health():
    return {"status": "ok", "model": MODEL_NAME, "threshold": MATCH_THRESHOLD}


@app.post("/v1/embed", dependencies=[Depends(require_token)])
def embed(body: ImageIn):
    """Enrollment: exactly one clear face -> normalized 512-d embedding + head pose."""
    faces = detect(decode_image(body.image))
    if not faces:
        raise HTTPException(422, "No face detected. Face the camera in good light.")
    if len(faces) > 1:
        raise HTTPException(422, "More than one face detected. Make sure you are alone.")
    face = faces[0]
    if min(face.bbox[2] - face.bbox[0], face.bbox[3] - face.bbox[1]) < MIN_FACE_PX:
        raise HTTPException(422, "Face too small. Move closer to the camera.")
    return {
        "embedding": np.round(face.normed_embedding, 6).tolist(),
        "det_score": round(float(face.det_score), 3),
        "pose": pose(face),
    }


@app.post("/v1/analyze", dependencies=[Depends(require_token)])
def analyze(body: AnalyzeIn):
    """Proctoring frame: face count, 1:1 match of the main face against the student's own references, head pose."""
    faces = detect(decode_image(body.image))
    out = {"face_count": len(faces), "similarity": None, "match": None, "pose": None}
    if not faces:
        return out
    face = faces[0]
    out["pose"] = pose(face)
    if body.references:
        refs = np.asarray(body.references, dtype=np.float32)
        if refs.ndim != 2 or refs.shape[1] != face.normed_embedding.shape[0]:
            raise HTTPException(400, "Reference embeddings have the wrong size")
        refs /= np.linalg.norm(refs, axis=1, keepdims=True)
        similarity = float(np.max(refs @ face.normed_embedding))
        out["similarity"] = round(similarity, 4)
        out["match"] = similarity >= MATCH_THRESHOLD
    return out
