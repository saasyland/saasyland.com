import { Easing } from "remotion"

export const FPS = 60

export const SURFACE_DURATION = 10 * FPS

export const TOUR_DURATION = 12 * FPS

export const BAND_DURATION = 8 * FPS

export const TERMINAL_DURATION = 11 * FPS

export const WIDE_DURATION = 22 * FPS

export const SEAM = 0.4 * FPS

export const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const

export const EASE = {
  GLIDE: Easing.bezier(0.4, 0, 0.2, 1),
  OUT: Easing.bezier(0.16, 1, 0.3, 1),
  SCROLL: Easing.bezier(0.65, 0, 0.35, 1),
  SWEEP: Easing.bezier(0.32, 0, 0.2, 1),
  TYPE: Easing.bezier(0.35, 0, 0.25, 1),
} as const
