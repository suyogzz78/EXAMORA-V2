import cv2
import numpy as np
import pytest

from app.pose import _FACE_3D, camera, pose_from_kps


def rot(pitch, yaw, roll):
    a, b, c = np.radians([pitch, yaw, roll])
    rx = np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]])
    ry = np.array([[np.cos(b), 0, np.sin(b)], [0, 1, 0], [-np.sin(b), 0, np.cos(b)]])
    rz = np.array([[np.cos(c), -np.sin(c), 0], [np.sin(c), np.cos(c), 0], [0, 0, 1]])
    return rx @ ry @ rz


@pytest.mark.parametrize("pitch,yaw,roll", [(0, 0, 0), (0, 30, 0), (0, -30, 0), (15, 0, 0), (-10, 20, 5)])
def test_recovers_known_pose(pitch, yaw, roll):
    w, h = 640, 480
    rvec, _ = cv2.Rodrigues(rot(pitch, yaw, roll))
    kps, _ = cv2.projectPoints(_FACE_3D, rvec, np.array([0.0, 0.0, 500.0]), camera(w, h), None)
    got = pose_from_kps(kps.reshape(5, 2), w, h)
    assert np.allclose(got, (pitch, yaw, roll), atol=2.0), got
