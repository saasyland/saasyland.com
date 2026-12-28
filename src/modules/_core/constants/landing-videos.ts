const POSTER_WIDTH = { BAND: 600, LARGE: 1280, PANEL: 800, SMALL: 640 } as const

const SIZE = {
  BAND: { height: 440, width: 1200 },
  SURFACE: { height: 1000, width: 1600 },
  TERMINAL: { height: 520, width: 1200 },
  WIDE: { height: 900, width: 1600 },
} as const

export const LANDING_VIDEOS = {
  DIRECTORY: "src/presentation/assets/motion",
  LOOP_VISIBLE_PERCENT: 10,
  POSTER_FORMAT: { AVIF: "avif", WEBP: "webp" },
  POSTER_WIDTHS: {
    "app-tour": [POSTER_WIDTH.SMALL, POSTER_WIDTH.PANEL, POSTER_WIDTH.LARGE],
    "cost-curve": [POSTER_WIDTH.BAND],
    "course-tour": [POSTER_WIDTH.PANEL],
    "coverage-run": [POSTER_WIDTH.BAND],
    "locale-format": [POSTER_WIDTH.BAND],
    "merge-gate": [POSTER_WIDTH.BAND],
    "page-designer": [POSTER_WIDTH.PANEL],
    "record-audit": [POSTER_WIDTH.BAND],
    "scaffold-cli": [POSTER_WIDTH.BAND],
  },
  SIZES: {
    "app-tour": SIZE.SURFACE,
    "cost-curve": SIZE.BAND,
    "course-tour": SIZE.WIDE,
    "coverage-run": SIZE.TERMINAL,
    "locale-format": SIZE.BAND,
    "merge-gate": SIZE.BAND,
    "page-designer": SIZE.SURFACE,
    "record-audit": SIZE.BAND,
    "scaffold-cli": SIZE.BAND,
  },
  TOUR_COURSE: "code-walkthrough",
} as const
