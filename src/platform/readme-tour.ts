import type { Locator, Page } from "@playwright/test"

export const HALF = 0.5

export const README_MEDIA_DIRECTORY = ".github/assets"

export const README_MEDIA = {
  ADMIN_BLOG_EDITOR: "admin-blog-editor.webp",
  ADMIN_CONSOLE_TOUR: "admin-console-tour.webp",
  ADMIN_COURSES: "admin-courses.webp",
  ADMIN_DASHBOARD: "admin-dashboard.webp",
  ADMIN_DASHBOARD_CHARTS: "admin-dashboard-charts.webp",
  ADMIN_ORDER_REFUND: "admin-order-refund.webp",
  ADMIN_USERS: "admin-users.webp",
  BLOG: "blog.webp",
  DOCS_PAGE: "docs-page.webp",
  FEATURES_PAGE: "features-page.webp",
  LANDING_PAGE: "landing-page.jpg",
  LANDING_PAGE_TOUR: "landing-page-tour.webp",
  WORKSPACE_BILLING: "workspace-billing.webp",
  WORKSPACE_LICENSE: "workspace-license.webp",
  WORKSPACE_OVERVIEW: "workspace-overview.webp",
  WORKSPACE_SETTINGS: "workspace-settings.webp",
  WORKSPACE_TOUR: "workspace-tour.webp",
} as const

export const TOUR = {
  FPS: 15,
  HERO_HOLD_SECONDS: 2.5,
  MAX_MEBIBYTES: 5,
  QUALITY: { MAX: 75, MIN: 60, STEP: 5 },
  SECTION_OFFSET_PX: -64,
  SLOW_MOTION: 4,
  TRAVEL_PX_PER_SECOND: 1400,
  TRAVEL_SECONDS: { MAX: 1.4, MIN: 0.6 },
  VIEWPORT: { height: 800, width: 1280 },
  WIDTH: 896,
} as const

const TOUR_HEIGHT = Math.round((TOUR.VIEWPORT.height * TOUR.WIDTH) / TOUR.VIEWPORT.width)

export const CURSOR = {
  FILL: "white",
  OUTLINE: "black",
  OUTLINE_PX: 1.2,
  PATH: "M3 2.5 L3 18.2 L7.1 14.4 L9.8 20.3 L12.7 19 L10.1 13.2 L15.8 13.2 Z",
  PRESS: { SCALE: 0.88, SECONDS: 0.2 },
  REST: { x: 1256, y: 600 },
  RIPPLE: { GROWTH: 0.8, OPACITY: 0.55, RADIUS_PX: 18, SECONDS: 0.45, START: 0.4, STROKE_PX: 2 },
  SCALE: 1.25,
  SHADOW: { BLUR_PX: 1.5, OFFSET_PX: 2, OPACITY: 0.5 },
  TIP: { x: 3, y: 2.5 },
} as const

export interface Point {
  readonly x: number
  readonly y: number
}

export const easeInOutSine = (progress: number): number => HALF - HALF * Math.cos(Math.PI * progress)

export const between = ({ from, progress, to }: { readonly from: number; readonly progress: number; readonly to: number }): number =>
  Math.round(from + (to - from) * progress)

export const travelSeconds = (distance: number): number =>
  Math.min(TOUR.TRAVEL_SECONDS.MAX, Math.max(TOUR.TRAVEL_SECONDS.MIN, distance / TOUR.TRAVEL_PX_PER_SECOND))

const svgAttributes = (attributes: Readonly<Record<string, number | string>>): string =>
  Object.entries(attributes)
    .map(([name, value]) => `${name}="${String(value)}"`)
    .join(" ")

const rippleRing = ({ point: { x, y }, ripple }: { readonly point: Point; readonly ripple: number }): string => {
  if (ripple <= 0 || ripple >= 1) {
    return ""
  }

  return `<circle ${svgAttributes({
    cx: x,
    cy: y,
    fill: "none",
    r: CURSOR.RIPPLE.RADIUS_PX * (CURSOR.RIPPLE.START + CURSOR.RIPPLE.GROWTH * ripple),
    stroke: CURSOR.FILL,
    "stroke-opacity": CURSOR.RIPPLE.OPACITY * (1 - ripple),
    "stroke-width": CURSOR.RIPPLE.STROKE_PX,
  })}/>`
}

export const cursorOverlay = ({
  pointer,
  pressed,
  ripple,
}: {
  readonly pointer: Point
  readonly pressed: boolean
  readonly ripple: number
}): Buffer => {
  const scale = pressed ? CURSOR.SCALE * CURSOR.PRESS.SCALE : CURSOR.SCALE
  const shadow = `<filter id="shadow"><feDropShadow ${svgAttributes({
    dx: 0,
    dy: CURSOR.SHADOW.OFFSET_PX,
    "flood-color": CURSOR.OUTLINE,
    "flood-opacity": CURSOR.SHADOW.OPACITY,
    stdDeviation: CURSOR.SHADOW.BLUR_PX,
  })}/></filter>`
  const arrow = `<path ${svgAttributes({
    d: CURSOR.PATH,
    fill: CURSOR.FILL,
    filter: "url(#shadow)",
    stroke: CURSOR.OUTLINE,
    "stroke-linejoin": "round",
    "stroke-width": CURSOR.OUTLINE_PX,
    transform: `translate(${String(pointer.x)} ${String(pointer.y)}) scale(${String(scale)}) translate(${String(-CURSOR.TIP.x)} ${String(-CURSOR.TIP.y)})`,
  })}/>`
  const canvas = svgAttributes({
    height: TOUR_HEIGHT,
    viewBox: `0 0 ${String(TOUR.VIEWPORT.width)} ${String(TOUR.VIEWPORT.height)}`,
    width: TOUR.WIDTH,
    xmlns: "http://www.w3.org/2000/svg",
  })

  return Buffer.from(`<svg ${canvas}>${shadow}${rippleRing({ point: pointer, ripple })}${arrow}</svg>`)
}

interface PageShot {
  readonly file: string
  readonly height?: number
  readonly path: string
  readonly ready?: (page: Page) => Promise<void>
  readonly top?: number
}

export interface View {
  readonly hold: number
  readonly top: number
}

export interface WorkspaceStop {
  readonly open?: (page: Page) => Locator
  readonly views: readonly View[]
}

interface SecondStep {
  readonly at: string
  readonly code: () => string
}

export interface SignIn {
  readonly email: string
  readonly from: string
  readonly password: string
  readonly secondStep?: SecondStep
  readonly to: string
}

export interface WorkspaceTour {
  readonly file: string
  readonly signIn: SignIn
  readonly stops: readonly WorkspaceStop[]
}

export interface ShotSession {
  readonly shots: readonly PageShot[]
  readonly signIn?: SignIn
}
