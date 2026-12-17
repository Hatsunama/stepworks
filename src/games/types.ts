import type { MotionField } from "../engine/motion.ts";
import type { Synth } from "../engine/audio.ts";

export type Surface = "floor" | "wall" | "table";
export type Group = "mechanic" | "slime" | "original" | "sports";

export interface GameMeta {
  id: string;
  title: string;
  blurb: string;
  howTo: string;
  surface: Surface;
  group: Group;
  source: string;
}

export interface Frame {
  w: number;
  h: number;
  dt: number;
  time: number;
  motion: MotionField;
  audio: Synth;
}

export interface Game {
  meta: GameMeta;
  init(w: number, h: number): void;
  resize(w: number, h: number): void;
  update(frame: Frame): void;
  draw(ctx: CanvasRenderingContext2D, frame: Frame): void;
  hud(): string;
}
