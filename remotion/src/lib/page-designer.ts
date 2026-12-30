import { interpolate } from "remotion"

import { CLAMP, EASE, FPS } from "../timing"

const CYCLE = 2.5 * FPS

export const ALIGNMENTS = ["left", "center", "right"] as const

type Alignment = (typeof ALIGNMENTS)[number]

const ALIGNMENT_SEQUENCE = ["left", "center", "right", "left"] as const satisfies readonly Alignment[]
const PADDING_SEQUENCE = [96, 128, 112, 96]
const EDITED_SHARE = 0.5

export const alignmentAt = (frame: number): Alignment =>
  ALIGNMENT_SEQUENCE[Math.min(ALIGNMENT_SEQUENCE.length - 1, Math.floor(frame / CYCLE))] ?? "left"

export const paddingAt = (frame: number): number =>
  Math.round(
    interpolate(
      frame,
      PADDING_SEQUENCE.map((_, index) => index * CYCLE),
      PADDING_SEQUENCE,
      { easing: EASE.OUT, ...CLAMP },
    ),
  )

export const isEditing = (frame: number): boolean =>
  interpolate(frame % CYCLE, [0, 0.08 * CYCLE, 0.5 * CYCLE, 0.7 * CYCLE], [0, 1, 1, 0], CLAMP) > EDITED_SHARE
