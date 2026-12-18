import { describe, expect, it } from "vite-plus/test"

import { CURSOR, TOUR, between, cursorOverlay, easeInOutSine, travelSeconds } from "~/src/platform/readme-tour"

const POINTER = { x: 10, y: 20 }

const overlay = ({ pressed = false, ripple = 0 }: { readonly pressed?: boolean; readonly ripple?: number }): string =>
  cursorOverlay({ pointer: POINTER, pressed, ripple }).toString()

describe("README tour motion", () => {
  it("eases from rest to rest through the middle of the move", () => {
    expect(easeInOutSine(0)).toBeCloseTo(0)
    expect(easeInOutSine(0.5)).toBeCloseTo(0.5)
    expect(easeInOutSine(1)).toBeCloseTo(1)
  })

  it("places a value part of the way between two others, on a whole pixel", () => {
    expect(between({ from: 100, progress: 0.25, to: 300 })).toBe(150)
    expect(between({ from: 0, progress: 0.5, to: 3 })).toBe(2)
  })

  it("travels at a set speed, but never faster or slower than the tour allows", () => {
    expect(travelSeconds(TOUR.TRAVEL_PX_PER_SECOND)).toBe(1)
    expect(travelSeconds(0)).toBe(TOUR.TRAVEL_SECONDS.MIN)
    expect(travelSeconds(TOUR.TRAVEL_PX_PER_SECOND * TOUR.TRAVEL_SECONDS.MAX * 2)).toBe(TOUR.TRAVEL_SECONDS.MAX)
  })
})

describe("README tour cursor", () => {
  it("draws the arrow at the pointer on a canvas the size of a tour frame", () => {
    const svg = overlay({})

    expect(svg).toContain(`width="${String(TOUR.WIDTH)}"`)
    expect(svg).toContain(`viewBox="0 0 ${String(TOUR.VIEWPORT.width)} ${String(TOUR.VIEWPORT.height)}"`)
    expect(svg).toContain(`translate(${String(POINTER.x)} ${String(POINTER.y)}) scale(${String(CURSOR.SCALE)})`)
  })

  it("shrinks the arrow while the button is pressed", () => {
    expect(overlay({ pressed: true })).toContain(`scale(${String(CURSOR.SCALE * CURSOR.PRESS.SCALE)})`)
  })

  it("draws the click ripple only while it is spreading", () => {
    expect(overlay({ ripple: 0 })).not.toContain("<circle")
    expect(overlay({ ripple: 0.5 })).toContain(`<circle cx="${String(POINTER.x)}" cy="${String(POINTER.y)}"`)
    expect(overlay({ ripple: 1 })).not.toContain("<circle")
  })
})
