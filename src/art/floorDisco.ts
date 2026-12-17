import { disc } from "../engine/draw.ts";
import { ellipse, grain, line, linear, motionPreference, polygon, radial, staticLayer, type Paint } from "./floorCanvas.ts";

interface Energy { energy: number }
const hues = [
  ["#f9d5ff", "#eb69ef", "#a947d7"],
  ["#dbfbff", "#65e7eb", "#3987d8"],
  ["#fff7ad", "#ffae65", "#f85299"],
  ["#edffc6", "#90fbb7", "#39caae"],
] as const;

function deck(ctx: Paint, w: number, h: number, detail: boolean) {
  const cols = Math.max(10, Math.floor(w / 32));
  const rows = Math.max(8, Math.floor(h / 32));
  const cw = w / cols, ch = h / rows;
  ctx.fillStyle = linear(ctx, 0, 0, w, h, [[0, "#2c2551"], [0.36, "#171d37"], [0.7, "#28203a"], [1, "#43253e"]]);
  ctx.fillRect(0, 0, w, h);
  const panel = linear(ctx, 0, 0, w, h, [[0, "#382948"], [0.4, "#24213b"], [0.78, "#39304a"], [1, "#553351"]]);
  const radius = Math.min(cw, ch) * 0.32;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const left = x * cw + 1, top = y * ch + 1;
    const px = (x + 0.5) * cw, py = (y + 0.5) * ch;
    ctx.globalAlpha = 0.7 + (x + y) % 3 * 0.14;
    polygon(ctx, panel, [[left + 3, top], [left + cw - 5, top], [left + cw - 2, top + 3], [left + cw - 2, top + ch - 5], [left + cw - 5, top + ch - 2], [left + 3, top + ch - 2], [left, top + ch - 5], [left, top + 3]]);
    line(ctx, "#bea6e33a", 1, [[left + 1, top + ch - 7], [left + 1, top + 4], [left + 4, top + 1], [left + cw - 7, top + 1]]);
    disc(ctx, px, py, radius * 0.82, "#0c1127");
    disc(ctx, px, py, radius * 0.66, x % 3 ? "#51496d" : "#57426b");
    disc(ctx, px, py, radius * 0.51, x % 3 ? "#271e3c" : "#2f2342");
    ellipse(ctx, px - radius * 0.28, py - radius * 0.31, radius * 0.21, radius * 0.09, "#baadd58a", -0.42);
    if (detail) line(ctx, "#aca4da5c", 0.8, [[left + 4, top + ch - 5], [left + 7, top + ch - 5]]);
  }
  ctx.globalAlpha = 1;
  if (detail) grain(ctx, w, h, 12, "#ddbbef1e", "#080e251a", 1700);
  ctx.fillStyle = linear(ctx, 0, 0, w, h, [[0, "#ffc1fa"], [0.27, "#8af3ed"], [0.53, "#bf7ff3"], [0.8, "#80e8f5"], [1, "#ffbee6"]]);
  ctx.fillRect(0, 0, w, 2);
  ctx.fillRect(0, h - 2, w, 2);
  ctx.fillRect(0, 0, 2, h);
  ctx.fillRect(w - 2, 0, 2, h);
}

export function createDiscoArt() {
  const background = staticLayer(deck);
  const reduced = motionPreference();
  return (ctx: Paint, w: number, h: number, cols: number, rows: number, grid: readonly Energy[], time: number) => {
    ctx.save();
    background(ctx, w, h);
    const cw = w / cols, ch = h / rows;
    const u = Math.min(cw, ch);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const e = grid[y * cols + x].energy;
      if (e < 0.008) continue;
      const tone = hues[(x + Math.floor(y / 2) + Math.floor(e * 2)) % hues.length];
      const px = (x + 0.5) * cw, py = (y + 0.5) * ch;
      const r = u * 0.32 * (0.4 + e * 0.8);
      const pulse = reduced() ? 1 : 0.88 + 0.12 * Math.sin(time * 4 - x * 0.23 - y * 0.32);
      ctx.globalAlpha = Math.min(0.85, e * 0.9) * pulse;
      ctx.fillStyle = radial(ctx, px, py, u * 0.76, [[0, tone[1]], [0.35, tone[2] + "bb"], [1, tone[2] + "00"]]);
      ctx.fillRect(px - u, py - u, u * 2, u * 2);
      ctx.globalAlpha = Math.min(1, e * 1.85);
      disc(ctx, px, py, r, tone[2]);
      ellipse(ctx, px, py - e * 0.9, r * 0.78, r * 0.78, radial(ctx, px - r * 0.26, py - r * 0.28, r * 1.36, [[0, tone[0]], [0.49, tone[1]], [1, tone[2]]]));
      ellipse(ctx, px - r * 0.24, py - r * 0.31, r * 0.29, r * 0.12, "#ffffffdb", -0.4);
      line(ctx, tone[1], 1.2, [[px - cw * 0.37, py + ch * 0.35], [px - cw * 0.21, py + ch * 0.35]]);
    }
    ctx.restore();
  };
}
