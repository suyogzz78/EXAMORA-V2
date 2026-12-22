"""Head pose from the detector's 5 keypoints, for hosts too small for the 3D-landmark model.

Fits a generic 3D face (eyes, nose tip, mouth corners) to the keypoints with solvePnP.
Coarser than landmark_3d_68, but enough for "looking away" and the left/right liveness sweep.
"""
import cv2
import numpy as np

# Generic face in mm, x right, y down, z away from the camera: left eye, right eye, nose tip, mouth L, mouth R.
_FACE_3D = np.array(
    [[-30.0, -35.0, 30.0], [30.0, -35.0, 30.0], [0.0, 0.0, 0.0], [-25.0, 30.0, 25.0], [25.0, 30.0, 25.0]]
)


def camera(width: int, height: int) -> np.ndarray:
    f = float(max(width, height))
    return np.array([[f, 0, width / 2], [0, f, height / 2], [0, 0, 1]])


def pose_from_kps(kps: np.ndarray, width: int, height: int) -> tuple[float, float, float]:
    """Returns (pitch, yaw, roll) in degrees for 5x2 image keypoints."""
    ok, rvec, _ = cv2.solvePnP(
        _FACE_3D, np.asarray(kps, dtype=np.float64), camera(width, height), None, flags=cv2.SOLVEPNP_EPNP
    )
    if not ok:
        return 0.0, 0.0, 0.0
    r, _ = cv2.Rodrigues(rvec)
    pitch = np.degrees(np.arctan2(-r[1, 2], r[2, 2]))
    yaw = np.degrees(np.arcsin(np.clip(r[0, 2], -1.0, 1.0)))
    roll = np.degrees(np.arctan2(-r[0, 1], r[0, 0]))
    return float(pitch), float(yaw), float(roll)
