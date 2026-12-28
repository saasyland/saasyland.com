import type { Remotion } from "../remotion.types"
import { Easing, interpolate } from "remotion"

import { CLAMP, EASE, FPS, TOUR_DURATION } from "../timing"
import { sidebarRowCenter } from "./app-tour-navigation"

const at = (seconds: number) => Math.round(seconds * FPS)

export const SCENE = { DASHBOARD: "dashboard", ORDERS: "orders", USERS: "users" } as const

export const SCENE_PAGE = {
  [SCENE.DASHBOARD]: "navigation.auth.admin.dashboard",
  [SCENE.ORDERS]: "navigation.payments.admin.orders",
  [SCENE.USERS]: "navigation.auth.admin.userManagement",
} as const

const CUT = { ORDERS: at(5.7), RETURN: at(9.3), USERS: at(2.65) } as const
const LEAVE = at(0.08)
const ENTER = at(0.4)

const SCENE_WINDOWS = {
  [SCENE.DASHBOARD]: [
    { end: CUT.USERS, start: -(LEAVE + ENTER) },
    { end: TOUR_DURATION, start: CUT.RETURN },
  ],
  [SCENE.ORDERS]: [{ end: CUT.RETURN, start: CUT.ORDERS }],
  [SCENE.USERS]: [{ end: CUT.ORDERS, start: CUT.USERS }],
} as const

export const PALETTE = {
  CLOSE: at(2.6),
  CLOSED: at(2.6) + at(0.14),
  OPEN: at(1.45),
  OPENED: at(1.45) + at(0.2),
  TYPED: 3,
  TYPING: at(1.85),
} as const

export const SEARCH = {
  BLINK: at(0.5),
  CLICK: at(3.45),
  FILTER: at(4.35),
  FILTERED: at(4.35) + at(0.35),
  TYPED: "chen",
  TYPING: at(3.65),
} as const

const KEYSTROKE = at(0.15)

export const SIDEBAR_CLICKS = [
  { click: at(5.65), page: SCENE_PAGE[SCENE.ORDERS] },
  { click: at(9.25), page: SCENE_PAGE[SCENE.DASHBOARD] },
] as const

export const CLICKS = [PALETTE.OPEN, SEARCH.CLICK, ...SIDEBAR_CLICKS.map(({ click }) => click)] as const

const PRESS = Math.round(0.09 * FPS)

const GRID = { BODY_TOP: 336, LEFT: 280, RIGHT: 1256, ROW: 60 } as const
const ORDERS_X = 720
const SIDEBAR_X = 112
const REST = { x: 1088, y: 150 } as const
const SEARCH_BUTTON = { x: 1131, y: 27 } as const
const SEARCH_FIELD = { x: 420, y: 310 } as const

const sidebarRow = (page: string) => ({ x: SIDEBAR_X, y: sidebarRowCenter(page) })

const orderRow = (index: number) => ({ x: ORDERS_X, y: GRID.BODY_TOP + GRID.ROW * index + GRID.ROW / 2 })

const PATH = [
  { frame: 0, ...REST },
  { frame: at(0.95), ...REST },
  { frame: at(1.4), ...SEARCH_BUTTON },
  { frame: at(2.75), ...SEARCH_BUTTON },
  { frame: at(3.4), ...SEARCH_FIELD },
  { frame: at(4.8), ...SEARCH_FIELD },
  { frame: at(5.6), ...sidebarRow(SCENE_PAGE[SCENE.ORDERS]) },
  { frame: at(6.2), ...sidebarRow(SCENE_PAGE[SCENE.ORDERS]) },
  { frame: at(6.9), ...orderRow(1) },
  { frame: at(7.6), ...orderRow(1) },
  { frame: at(8.2), ...orderRow(3) },
  { frame: at(8.6), ...orderRow(3) },
  { frame: at(9.2), ...sidebarRow(SCENE_PAGE[SCENE.DASHBOARD]) },
  { frame: at(9.7), ...sidebarRow(SCENE_PAGE[SCENE.DASHBOARD]) },
  { frame: at(11.0), ...REST },
  { frame: at(12), ...REST },
] as const

const PATH_FRAMES = PATH.map(({ frame }) => frame)
const PATH_X = PATH.map(({ x }) => x)
const PATH_Y = PATH.map(({ y }) => y)
const PATH_OPTIONS = { easing: Easing.bezier(0.45, 0, 0.2, 1), ...CLAMP }

export const sceneAt = (frame: number): Remotion["scene"] => {
  if (frame < CUT.USERS || frame >= CUT.RETURN) {
    return SCENE.DASHBOARD
  }

  return frame < CUT.ORDERS ? SCENE.USERS : SCENE.ORDERS
}

export const scenePresence = ({ frame, scene }: Readonly<{ frame: number; scene: Remotion["scene"] }>): number =>
  Math.max(
    ...SCENE_WINDOWS[scene].map(({ end, start }) =>
      Math.min(
        interpolate(frame, [start + LEAVE, start + LEAVE + ENTER], [0, 1], { easing: EASE.OUT, ...CLAMP }),
        interpolate(frame, [end, end + LEAVE], [1, 0], CLAMP),
      ),
    ),
  )

export const pointerAt = (frame: number): { x: number; y: number } => ({
  x: interpolate(frame, PATH_FRAMES, PATH_X, PATH_OPTIONS),
  y: interpolate(frame, PATH_FRAMES, PATH_Y, PATH_OPTIONS),
})

export const isPressing = ({ click, frame }: Readonly<{ click: number; frame: number }>): boolean =>
  frame >= click - PRESS && frame < click + PRESS

export const isRowHovered = ({ frame, row }: Readonly<{ frame: number; row: number }>): boolean => {
  const { x, y } = pointerAt(frame)
  const top = GRID.BODY_TOP + GRID.ROW * row

  return x > GRID.LEFT && x < GRID.RIGHT && y >= top && y < top + GRID.ROW
}

export const typedText = ({ frame, start, text }: Readonly<{ frame: number; start: number; text: string }>): string =>
  Array.from(text)
    .slice(0, Math.max(0, Math.floor((frame - start) / KEYSTROKE) + 1))
    .join("")
