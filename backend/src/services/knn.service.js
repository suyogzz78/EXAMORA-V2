/**
 * KNN Face Verification Service
 *
 * We store 128-dim face descriptors (from face-api.js on the frontend).
 * The frontend sends the descriptor vector; we compare with stored descriptors
 * using Euclidean distance — exactly how face-api's FaceMatcher works,
 * but here we do it server-side for verification logging and audit trails.
 *
 * KNN (k=1 nearest neighbor) with Euclidean distance threshold:
 *   - distance < 0.4  → confident match
 *   - distance < 0.6  → probable match
 *   - distance >= 0.6 → mismatch / unknown person
 */

const MATCH_THRESHOLD = 0.5;   // Strict: 0.4 | Lenient: 0.6
const HIGH_CONF_THRESHOLD = 0.35;

/**
 * Euclidean distance between two float vectors.
 */
function euclideanDistance(a, b) {
  if (!a || !b || a.length !== b.length) return Infinity;
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    sum += (a[i] - b[i]) ** 2;
  }
  return Math.sqrt(sum);
}

/**
 * KNN (k=1) match: compare a live descriptor against a stored one.
 * Returns { matched, distance, confidence }
 */
export function knnVerifyFace(liveDescriptor, storedDescriptor) {
  const distance = euclideanDistance(liveDescriptor, storedDescriptor);
  const matched = distance < MATCH_THRESHOLD;
  // Normalize confidence: 0 distance → 1.0, threshold distance → 0.5, > threshold → < 0.5
  const confidence = Math.max(0, 1 - distance / (MATCH_THRESHOLD * 2));
  return { matched, distance, confidence };
}

/**
 * KNN against multiple stored descriptors (for a single student with
 * multiple reference photos, take the nearest neighbor).
 */
export function knnVerifyFaceMultiple(liveDescriptor, storedDescriptors) {
  let bestDistance = Infinity;
  for (const stored of storedDescriptors) {
    const d = euclideanDistance(liveDescriptor, stored);
    if (d < bestDistance) bestDistance = d;
  }
  const matched = bestDistance < MATCH_THRESHOLD;
  const confidence = Math.max(0, 1 - bestDistance / (MATCH_THRESHOLD * 2));
  return { matched, distance: bestDistance, confidence };
}

/**
 * Classify a proctoring event from head-pose + gaze angles.
 * Returns { violation: bool, type: string|null, severity: string }
 *
 * headPose: { yaw, pitch, roll } in degrees
 * gazeAngle: { x, y } in degrees (horizontal/vertical from center)
 */
export function analyzeProctoring({ headPose, gazeAngle, faceCount }) {
  const violations = [];

  // Multiple faces
  if (faceCount > 1) {
    violations.push({ type: 'multiple_faces', severity: 'high' });
  }

  // No face detected
  if (faceCount === 0) {
    violations.push({ type: 'face_not_detected', severity: 'medium' });
  }

  if (faceCount === 1) {
    // Head pose checks
    if (headPose) {
      if (Math.abs(headPose.yaw) > 30) {
        violations.push({
          type: 'head_pose_violation',
          severity: Math.abs(headPose.yaw) > 45 ? 'high' : 'medium',
          metadata: { yaw: headPose.yaw },
        });
      }
      if (Math.abs(headPose.pitch) > 25) {
        violations.push({
          type: 'head_pose_violation',
          severity: 'medium',
          metadata: { pitch: headPose.pitch },
        });
      }
    }

    // Gaze deviation
    if (gazeAngle) {
      const deviation = Math.sqrt(gazeAngle.x ** 2 + gazeAngle.y ** 2);
      if (deviation > 25) {
        violations.push({
          type: 'gaze_deviation',
          severity: deviation > 40 ? 'high' : 'medium',
          metadata: { gazeX: gazeAngle.x, gazeY: gazeAngle.y, deviation },
        });
      }
    }
  }

  return violations;
}
