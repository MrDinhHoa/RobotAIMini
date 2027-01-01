/** Real shape of a routed wire: the polyline with every corner i rounded by radius r[i]. Plain arrays, mm. */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const along = (a, b, d) => { const v = sub(b, a); const k = d / (len(v) || 1); return [a[0] + v[0] * k, a[1] + v[1] * k, a[2] + v[2] * k]; };

/** Largest radius that still fits between the neighbours of corner i. */
export function maxRadius(pts, i) {
  const half = (a, b, end) => len(sub(a, b)) * (end ? 0.9 : 0.5);
  return Math.min(half(pts[i], pts[i - 1], i === 1), half(pts[i], pts[i + 1], i === pts.length - 2));
}

/** Points along corner i only (quadratic curve). */
export function cornerPoints(pts, i, r, n = 8) {
  const b = pts[i];
  const p = along(b, pts[i - 1], r);
  const q = along(b, pts[i + 1], r);
  return Array.from({ length: n + 1 }, (_, k) => {
    const t = k / n;
    const s = 1 - t;
    return [0, 1, 2].map((a) => s * s * p[a] + 2 * s * t * b[a] + t * t * q[a]);
  });
}

export function wirePath(pts, r) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    for (const p of r[i - 1] > 0.05 ? cornerPoints(pts, i, r[i - 1]) : [pts[i]]) if (len(sub(p, out.at(-1))) > 0.02) out.push(p);
  }
  out.push(pts.at(-1));
  return out;
}

/** Evenly spaced samples of a path. */
export function resample(path, step) {
  const out = [path[0]];
  for (let i = 1; i < path.length; i++) {
    const n = Math.max(1, Math.ceil(len(sub(path[i], path[i - 1])) / step));
    for (let k = 1; k <= n; k++) out.push(path[i].map((v, a) => path[i - 1][a] + ((v - path[i - 1][a]) * k) / n));
  }
  return out;
}
