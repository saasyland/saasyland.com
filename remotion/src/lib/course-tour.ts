import type { LandingVideoCourse } from "../../../src/data/landing-videos"

import { interpolate } from "remotion"

import { CLAMP, EASE, FPS, WIDE_DURATION } from "../timing"

export const AUTHOR_PHOTO = "author.jpg"

export const LESSON_ACCESS = { PAID: "paid", PREVIEW: "preview" } as const

const CHAPTERS_SHOWN = 2
const LESSONS_SHOWN = 3

export const FADE = 0.4 * FPS
const FOCUS = 0.25 * FPS
const PRESS = 0.12 * FPS
const LAST_FRAME = WIDE_DURATION - 1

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

const PUSH_IN = 1.06

type Chapter = LandingVideoCourse["chapters"][number]

export type Lesson = Chapter["lessons"][number]

export const tourChapters = (course: LandingVideoCourse): Chapter[] =>
  course.chapters.slice(0, CHAPTERS_SHOWN).map((chapter) => ({ ...chapter, lessons: chapter.lessons.slice(0, LESSONS_SHOWN) }))

export const tourLessons = (course: LandingVideoCourse): Lesson[] => tourChapters(course).flatMap(({ lessons }) => lessons)

export const focusAt = ({ frame, from, until = LAST_FRAME }: Readonly<{ frame: number; from: number; until?: number }>): number =>
  interpolate(frame, [from, from + FOCUS, until, until + FOCUS], [0, 1, 1, 0], CLAMP)

export const pressAt = ({ frame, from }: Readonly<{ frame: number; from: number }>): number =>
  interpolate(frame, [from, from + PRESS, from + 2 * PRESS], [0, 1, 0], CLAMP)

export const lockedAt = (frame: number): number =>
  interpolate(frame, [CUE.LOCKED_IN, CUE.LOCKED_IN + FADE], [0, 1], { easing: EASE.GLIDE, ...CLAMP })

export const portraitScaleAt = (frame: number): number => {
  if (frame < CUE.PORTRAIT_IN) {
    return interpolate(frame, [0, CUE.PORTRAIT_OUT + FADE], [1, PUSH_IN], CLAMP)
  }

  return interpolate(frame, [CUE.PORTRAIT_IN, LAST_FRAME], [PUSH_IN, 1], { easing: EASE.OUT, ...CLAMP })
}

export const outlineAt = (focus: number): string =>
  `color-mix(in oklch, var(--color-ring) ${String(Math.round(focus * 100))}%, transparent)`
