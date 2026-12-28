import { README } from "~/src/modules/_core/constants/readme"
import type { Readme } from "~/src/modules/_core/types/readme"

const TOUR_HEIGHT = Math.round((README.TOUR.VIEWPORT.height * README.TOUR.WIDTH) / README.TOUR.VIEWPORT.width)

const HALF = 0.5

export const halfOf = (length: number): number => length * HALF

export const easeInOutSine = (progress: number): number => halfOf(1 - Math.cos(Math.PI * progress))

export const between = ({ from, progress, to }: { readonly from: number; readonly progress: number; readonly to: number }): number =>
  Math.round(from + (to - from) * progress)

export const travelSeconds = (distance: number): number =>
  Math.min(README.TOUR.TRAVEL_SECONDS.MAX, Math.max(README.TOUR.TRAVEL_SECONDS.MIN, distance / README.TOUR.TRAVEL_PX_PER_SECOND))

const svgAttributes = (attributes: Readonly<Record<string, number | string>>): string =>
  Object.entries(attributes)
    .map(([name, value]) => `${name}="${value}"`)
    .join(" ")

const rippleRing = ({ point: { x, y }, ripple }: { readonly point: Readme["point"]; readonly ripple: number }): string => {
  if (ripple <= 0 || ripple >= 1) {
    return ""
  }

  return `<circle ${svgAttributes({
    cx: x,
    cy: y,
    fill: "none",
    r: README.CURSOR.RIPPLE.RADIUS_PX * (README.CURSOR.RIPPLE.START + README.CURSOR.RIPPLE.GROWTH * ripple),
    stroke: README.CURSOR.FILL,
    "stroke-opacity": README.CURSOR.RIPPLE.OPACITY * (1 - ripple),
    "stroke-width": README.CURSOR.RIPPLE.STROKE_PX,
  })}/>`
}

export const cursorOverlay = ({
  pointer,
  pressed,
  ripple,
}: {
  readonly pointer: Readme["point"]
  readonly pressed: boolean
  readonly ripple: number
}): Buffer => {
  const scale = pressed ? README.CURSOR.SCALE * README.CURSOR.PRESS.SCALE : README.CURSOR.SCALE
  const shadow = `<filter id="shadow"><feDropShadow ${svgAttributes({
    dx: 0,
    dy: README.CURSOR.SHADOW.OFFSET_PX,
    "flood-color": README.CURSOR.OUTLINE,
    "flood-opacity": README.CURSOR.SHADOW.OPACITY,
    stdDeviation: README.CURSOR.SHADOW.BLUR_PX,
  })}/></filter>`
  const arrow = `<path ${svgAttributes({
    d: README.CURSOR.PATH,
    fill: README.CURSOR.FILL,
    filter: "url(#shadow)",
    stroke: README.CURSOR.OUTLINE,
    "stroke-linejoin": "round",
    "stroke-width": README.CURSOR.OUTLINE_PX,
    transform: `translate(${pointer.x} ${pointer.y}) scale(${scale}) translate(${-README.CURSOR.TIP.x} ${-README.CURSOR.TIP.y})`,
  })}/>`
  const canvas = svgAttributes({
    height: TOUR_HEIGHT,
    viewBox: `0 0 ${README.TOUR.VIEWPORT.width} ${README.TOUR.VIEWPORT.height}`,
    width: README.TOUR.WIDTH,
    xmlns: "http://www.w3.org/2000/svg",
  })

  return Buffer.from(`<svg ${canvas}>${shadow}${rippleRing({ point: pointer, ripple })}${arrow}</svg>`)
}
