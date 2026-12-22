const ML_URL = process.env.ML_URL || 'http://localhost:8000';

// Calls the internal face service. 4xx from it means "bad image" -> surfaced to the user as 400.
const call = async (path, body) => {
  const res = await fetch(`${ML_URL}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-internal-token': process.env.ML_INTERNAL_TOKEN },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(typeof data.detail === 'string' ? data.detail : 'Face service error');
    err.statusCode = res.status >= 400 && res.status < 500 && res.status !== 401 ? 400 : 502;
    throw err;
  }
  return data;
};

export const ml = {
  embed: (image) => call('/v1/embed', { image }),
  analyze: (image, references = []) => call('/v1/analyze', { image, references }),
};

export const MATCH_THRESHOLD = Number(process.env.MATCH_THRESHOLD || 0.35);

const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);

/**
 * Liveness + consistency over a guided capture (straight / left / right).
 * A printed photo or a still screen can't produce a real yaw sweep.
 * items: [{ embedding?, similarity?, pose }]
 */
export const checkCapture = (items, { minYawSpread = 25 } = {}) => {
  const yaws = items.map((i) => i.pose.yaw);
  if (Math.min(...yaws) > -10 || Math.max(...yaws) < 10 || Math.max(...yaws) - Math.min(...yaws) < minYawSpread) {
    return 'Liveness check failed: turn your head clearly left and right when asked.';
  }
  const first = items[0].embedding;
  if (first && items.some((i) => dot(i.embedding, first) < MATCH_THRESHOLD)) {
    return 'The captured frames do not look like the same person. Please retry.';
  }
  return null;
};
