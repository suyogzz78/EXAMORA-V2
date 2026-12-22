import base64
import os

os.environ.setdefault("ML_INTERNAL_TOKEN", "test-token")

import cv2  # noqa: E402
import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from insightface.data import get_image  # noqa: E402

from app.main import MATCH_THRESHOLD, app, face_app  # noqa: E402

client = TestClient(app)
H = {"X-Internal-Token": "test-token"}


def b64(img):
    return "data:image/jpeg;base64," + base64.b64encode(cv2.imencode(".jpg", img)[1]).decode()


@pytest.fixture(scope="module")
def people():
    """Single-face crops cut out of insightface's bundled group photo."""
    group = get_image("t1")
    crops = []
    for f in sorted(face_app.get(group), key=lambda f: f.bbox[0]):
        x1, y1, x2, y2 = f.bbox.astype(int)
        w, h = x2 - x1, y2 - y1
        crop = group[max(0, y1 - h // 2):y2 + h // 2, max(0, x1 - w // 2):x2 + w // 2]
        crops.append(cv2.resize(crop, None, fx=3, fy=3))
    return group, crops


def test_health():
    assert client.get("/health").json()["status"] == "ok"


def test_rejects_bad_token():
    assert client.post("/v1/embed", json={"image": "x"}).status_code == 401


def test_rejects_garbage_image():
    assert client.post("/v1/embed", json={"image": "not-base64!!"}, headers=H).status_code == 400


def test_no_face(people):
    blank = people[1][0] * 0
    assert client.post("/v1/embed", json={"image": b64(blank)}, headers=H).status_code == 422


def test_multiple_faces(people):
    group, _ = people
    r = client.post("/v1/analyze", json={"image": b64(group)}, headers=H).json()
    assert r["face_count"] > 1
    assert client.post("/v1/embed", json={"image": b64(group)}, headers=H).status_code == 422


def test_same_person_matches_other_person_does_not(people):
    _, crops = people
    a, b = crops[0], crops[2]
    emb_a = client.post("/v1/embed", json={"image": b64(a)}, headers=H).json()["embedding"]
    emb_b = client.post("/v1/embed", json={"image": b64(b)}, headers=H).json()["embedding"]
    assert len(emb_a) == 512

    # Same person, mirrored and darkened: must still match.
    a_variant = cv2.convertScaleAbs(cv2.flip(a, 1), alpha=0.6, beta=0)
    same = client.post("/v1/analyze", json={"image": b64(a_variant), "references": [emb_a]}, headers=H).json()
    assert same["match"] is True, same
    assert same["pose"] is not None

    other = client.post("/v1/analyze", json={"image": b64(a), "references": [emb_b]}, headers=H).json()
    assert other["match"] is False, other
