import type { LandingVideoCourse } from "../../../src/data/landing-videos"

import { interpolate } from "remotion"

import { CLAMP, EASE, FPS } from "../timing"

export const AUTHOR_PHOTO = "author.jpg"

export const LESSON_ACCESS = { PAID: "paid", PREVIEW: "preview" } as const

export const FADE = 0.4 * FPS
const FOCUS = 0.25 * FPS
const PRESS = 0.12 * FPS

export const CUE = {
  BUTTON_FOCUS: 16.3 * FPS,
  BUTTON_PRESS: 17.1 * FPS,
  CAPTION_IN: 20.2 * FPS,
  CAPTION_OUT: 2.6 * FPS,
  LESSON_IN: 8.5 * FPS,
  LOCKED_IN: 14.7 * FPS,
  NEXT_FOCUS: 13.7 * FPS,
  NEXT_PRESS: 14.4 * FPS,
  PORTRAIT_IN: 18.6 * FPS,
  PORTRAIT_OUT: 3.4 * FPS,
  ROW_FOCUS: 7.3 * FPS,
  ROW_PRESS: 8.1 * FPS,
  SCROLL_FROM: 5.4 * FPS,
  SCROLL_TO: 6.8 * FPS,
  TYPE_FROM: 9.1 * FPS,
  TYPE_TO: 13.3 * FPS,
} as const

export type Lesson = LandingVideoCourse["chapters"][number]["lessons"][number]

export const fadeAt = ({ frame, from, length = FADE }: Readonly<{ frame: number; from: number; length?: number }>): number =>
  interpolate(frame, [from, from + length], [0, 1], { easing: EASE.GLIDE, ...CLAMP })

export const focusAt = ({ frame, from }: Readonly<{ frame: number; from: number }>): number =>
  interpolate(frame, [from, from + FOCUS], [0, 1], CLAMP)

export const pressAt = ({ frame, from }: Readonly<{ frame: number; from: number }>): number =>
  interpolate(frame, [from, from + PRESS, from + 2 * PRESS], [0, 1, 0], CLAMP)

export const ringColor = (focus: number): string =>
  `color-mix(in oklch, var(--color-ring) ${String(Math.round(focus * 100))}%, transparent)`

export const lessonWith = ({ access, course }: Readonly<{ access: string; course: LandingVideoCourse }>): Lesson => {
  const lesson = course.chapters.flatMap(({ lessons }) => lessons).find((candidate) => candidate.access === access)

  if (!lesson) {
    throw new Error(`The course tour shows no lesson with the access ${access}`)
  }

  return lesson
}
