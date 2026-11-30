export interface Pt {
  x: number;
  y: number;
}

export type Letter =
  | "O"
  | "I"
  | "L"
  | "Z"
  | "S"
  | "C"
  | "U"
  | "V"
  | "?";

function isEss(points: Pt[]): boolean {
  const runs: { dx: number; dy: number }[] = [];
  let rx = 0;
  let ry = 0;
  let lastQx = 0;
  let lastQy = 0;
  const flush = () => {
    if (Math.hypot(rx, ry) > 1) runs.push({ dx: rx, dy: ry });
    rx = 0;
    ry = 0;
  };
  for (let i = 1; i < points.length; i++) {
    const dx = points[i].x - points[i - 1].x;
    const dy = points[i].y - points[i - 1].y;
    const qx = Math.abs(dx) >= Math.abs(dy) ? Math.sign(dx) : 0;
    const qy = Math.abs(dy) > Math.abs(dx) ? Math.sign(dy) : 0;
    if (i > 1 && (qx !== lastQx || qy !== lastQy) && (qx !== 0 || qy !== 0)) {
      flush();
    }
    rx += dx;
    ry += dy;
    if (qx !== 0 || qy !== 0) {
      lastQx = qx;
      lastQy = qy;
    }
  }
  flush();
  const horizontal = runs.filter((run) => Math.abs(run.dx) > Math.abs(run.dy) * 1.5);
  if (horizontal.length < 3) return false;
  let flips = 0;
  for (let i = 1; i < horizontal.length; i++) {
    if (Math.sign(horizontal[i].dx) !== Math.sign(horizontal[i - 1].dx)) flips++;
  }
  const vertical = runs.some((run) => Math.abs(run.dy) > Math.abs(run.dx) * 1.5);
  return flips >= 2 && vertical;
}

function countCorners(points: Pt[]): number {
  let corners = 0;
  for (let i = 2; i < points.length; i++) {
    const ax = points[i - 1].x - points[i - 2].x;
    const ay = points[i - 1].y - points[i - 2].y;
    const bx = points[i].x - points[i - 1].x;
    const by = points[i].y - points[i - 1].y;
    const la = Math.hypot(ax, ay);
    const lb = Math.hypot(bx, by);
    if (la < 1e-6 || lb < 1e-6) continue;
    const dot = (ax * bx + ay * by) / (la * lb);
    const angle = Math.acos(Math.max(-1, Math.min(1, dot)));
    if (angle > 0.9) corners++;
  }
  return corners;
}

export function recognize(points: Pt[]): Letter {
  if (points.length < 8) return "?";

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  const bw = maxX - minX;
  const bh = maxY - minY;
  const aspect = bw > bh ? bw / (bh || 1) : bh / (bw || 1);

  const first = points[0];
  const last = points[points.length - 1];
  const diag = Math.hypot(bw, bh) || 1;
  const closure = Math.hypot(last.x - first.x, last.y - first.y) / diag;

  const corners = countCorners(points);

  if (isEss(points)) return "S";

  if (
    bh > bw * 1.15 &&
    aspect > 2.8 &&
    closure > 0.75 &&
    corners <= 1
  ) {
    return "I";
  }
  if (
    bw > bh * 1.15 &&
    aspect > 2.8 &&
    closure > 0.75 &&
    corners <= 1
  ) {
    return "I";
  }

  const roundish =
    aspect < 1.45 && closure < 0.35 && (corners >= 4 || points.length >= 16);
  if (roundish) {
    return "O";
  }

  if (corners >= 2 && closure > 0.85 && bw >= bh * 0.85) {
    return "Z";
  }

  if (
    corners === 1 &&
    closure > 0.5 &&
    aspect < 2.8 &&
    bh >= bw * 0.55
  ) {
    return "L";
  }

  if (corners >= 2 && closure > 0.5 && aspect < 1.7) {
    return "U";
  }

  if (corners === 1 && closure < 0.25 && aspect > 1.4) {
    return "V";
  }

  if (corners >= 2 && closure > 0.35 && closure < 0.75) {
    return "S";
  }

  if (corners >= 2 && aspect > 1.2 && closure > 0.45) {
    return "C";
  }

  return "?";
}