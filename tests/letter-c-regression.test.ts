import assert from "node:assert/strict";
import test from "node:test";
import { recognize, type Pt } from "../src/engine/letters.ts";

function arc(start: number, end: number): Pt[] {
  return Array.from({ length: 32 }, (_, i) => {
    const angle = start + (end - start) * i / 31;
    return { x: 100 + 50 * Math.cos(angle), y: 100 + 50 * Math.sin(angle) };
  });
}

function stroke(vertices: [number, number][]): Pt[] {
  return vertices.flatMap(([x, y], i) => {
    const next = vertices[i + 1];
    if (!next) return [{ x, y }];
    return Array.from({ length: 6 }, (_, j) => ({
      x: x + (next[0] - x) * j / 6,
      y: y + (next[1] - y) * j / 6,
    }));
  });
}

const curves = [
  { name: "smooth C", points: arc(Math.PI / 4, 7 * Math.PI / 4) },
  { name: "polygonal C", points: stroke([[80, 20], [20, 20], [20, 100], [80, 100]]) },
];

for (const { name, points } of curves) {
  test(`recognizes a ${name} drawn from top to bottom`, () => {
    const topToBottom = points[0].y < points.at(-1)!.y ? points : [...points].reverse();
    assert.equal(recognize(topToBottom), "C");
  });

  test(`recognizes a ${name} drawn from bottom to top`, () => {
    const bottomToTop = points[0].y > points.at(-1)!.y ? points : [...points].reverse();
    assert.equal(recognize(bottomToTop), "C");
  });
}

test("keeps an almost closed O and strokes for U, S, and E distinct from C", () => {
  const examples = [
    ["O", arc(Math.PI / 16, 31 * Math.PI / 16)],
    ["U", stroke([[20, 20], [20, 100], [80, 100], [80, 20]])],
    ["S", stroke([[80, 20], [20, 20], [20, 60], [80, 60], [80, 100], [20, 100]])],
    ["E", stroke([[80, 20], [20, 20], [20, 100], [80, 100], [20, 100], [20, 60], [70, 60]])],
  ] as const;
  for (const [letter, points] of examples) {
    assert.equal(recognize(points), letter);
    assert.equal(recognize([...points].reverse()), letter);
  }
});
