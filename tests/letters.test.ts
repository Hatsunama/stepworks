import assert from "node:assert/strict";
import { recognize, type Pt } from "../src/engine/letters.ts";

function circle(cx: number, cy: number, r: number, n: number): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    pts.push({ x: cx + Math.cos(t) * r, y: cy + Math.sin(t) * r });
  }
  return pts;
}

function line(x0: number, y0: number, x1: number, y1: number, n: number): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    pts.push({ x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t });
  }
  return pts;
}

function polyline(segments: [Pt, Pt][], pointsPerSeg: number): Pt[] {
  const pts: Pt[] = [];
  for (const [a, b] of segments) {
    for (let i = 0; i < pointsPerSeg; i++) {
      const t = i / pointsPerSeg;
      pts.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  }
  const last = segments[segments.length - 1][1];
  pts.push({ x: last.x, y: last.y });
  return pts;
}

assert.equal(recognize(circle(50, 50, 30, 24)), "O");
assert.equal(recognize(line(50, 10, 50, 110, 12)), "I");

assert.equal(
  recognize(
    polyline(
      [
        [{ x: 30, y: 20 }, { x: 30, y: 80 }],
        [{ x: 30, y: 80 }, { x: 90, y: 80 }],
      ],
      6,
    ),
  ),
  "L",
);

assert.equal(
  recognize(
    polyline(
      [
        [{ x: 20, y: 30 }, { x: 80, y: 30 }],
        [{ x: 80, y: 30 }, { x: 25, y: 90 }],
        [{ x: 25, y: 90 }, { x: 85, y: 90 }],
      ],
      5,
    ),
  ),
  "Z",
);

assert.equal(
  recognize(
    polyline(
      [
        [{ x: 10, y: 10 }, { x: 70, y: 10 }],
        [{ x: 70, y: 10 }, { x: 70, y: 40 }],
        [{ x: 70, y: 40 }, { x: 10, y: 40 }],
        [{ x: 10, y: 40 }, { x: 10, y: 70 }],
        [{ x: 10, y: 70 }, { x: 70, y: 70 }],
      ],
      4,
    ),
  ),
  "S",
);

assert.equal(recognize([{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 0 }]), "?");

console.log("letters.test.ts: all passed");