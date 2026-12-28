import { describe, expect, it } from "vite-plus/test"

import { README } from "~/src/modules/_core/constants/readme"

import { between, cursorOverlay, easeInOutSine, travelSeconds } from "~/src/lib/readme/readme-tour"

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
    expect(travelSeconds(README.TOUR.TRAVEL_PX_PER_SECOND)).toBe(1)
    expect(travelSeconds(0)).toBe(README.TOUR.TRAVEL_SECONDS.MIN)
    expect(travelSeconds(README.TOUR.TRAVEL_PX_PER_SECOND * README.TOUR.TRAVEL_SECONDS.MAX * 2)).toBe(README.TOUR.TRAVEL_SECONDS.MAX)
  })
})

describe("README tour cursor", () => {
  it("draws the arrow at the pointer on a canvas the size of a tour frame", () => {
    const svg = overlay({})

    expect(svg).toContain(`width="${README.TOUR.WIDTH}"`)
    expect(svg).toContain(`viewBox="0 0 ${README.TOUR.VIEWPORT.width} ${README.TOUR.VIEWPORT.height}"`)
    expect(svg).toContain(`translate(${POINTER.x} ${POINTER.y}) scale(${README.CURSOR.SCALE})`)
  })

  it("shrinks the arrow while the button is pressed", () => {
    expect(overlay({ pressed: true })).toContain(`scale(${README.CURSOR.SCALE * README.CURSOR.PRESS.SCALE})`)
  })

  it("draws the click ripple only while it is spreading", () => {
    expect(overlay({ ripple: 0 })).not.toContain("<circle")
    expect(overlay({ ripple: 0.5 })).toContain(`<circle cx="${POINTER.x}" cy="${POINTER.y}"`)
    expect(overlay({ ripple: 1 })).not.toContain("<circle")
  })
})
