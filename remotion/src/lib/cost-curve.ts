import { LANDING_VIDEOS } from "../../../src/modules/_core/constants/landing-videos"

import { interpolate } from "remotion"

import { CLAMP, EASE, FPS } from "../timing"

const SIZE = LANDING_VIDEOS.SIZES["cost-curve"]
const PADDING = 52

export const CHART = { BOTTOM: SIZE.height - PADDING - 46, LEFT: PADDING, RIGHT: SIZE.width - PADDING, TOP: 214 } as const

const DRAW_START = 0.6 * FPS
const DRAW_END = 5.4 * FPS

const SAMPLES = 64
const FREE_TIER = 0.18
const GROWTH = 1.7

const meteredCost = (share: number): number => (share <= FREE_TIER ? 0 : ((share - FREE_TIER) / (1 - FREE_TIER)) ** GROWTH)

export const progressAt = (frame: number): number => interpolate(frame, [DRAW_START, DRAW_END], [0, 1], { easing: EASE.SWEEP, ...CLAMP })

export const chartX = (share: number): number => CHART.LEFT + (CHART.RIGHT - CHART.LEFT) * share

export const meteredPath = (progress: number): string =>
  Array.from({ length: SAMPLES + 1 }, (_, index) => {
    const share = (index / SAMPLES) * progress
    const y = CHART.BOTTOM - (CHART.BOTTOM - CHART.TOP) * meteredCost(share)

    return `${index === 0 ? "M" : "L"}${chartX(share).toFixed(1)} ${y.toFixed(1)}`
  }).join(" ")
