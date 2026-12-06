export const DARK_TOKENS = {
  background: "oklch(0.168 0.005 265)",
  border: "oklch(1 0 0 / 10%)",
  card: "oklch(0.204 0.006 265)",
  "chart-2": "oklch(0.55 0.075 245)",
  destructive: "oklch(0.704 0.191 22.216)",
  foreground: "oklch(0.977 0.002 265)",
  input: "oklch(1 0 0 / 13%)",
  muted: "oklch(0.246 0.007 265)",
  "muted-foreground": "oklch(0.715 0.012 265)",
  popover: "oklch(0.199 0.006 265)",
  ring: "oklch(0.775 0.108 199)",
  sidebar: "oklch(0.152 0.005 265)",
  "sidebar-accent": "oklch(0.246 0.007 265)",
  "sidebar-border": "oklch(1 0 0 / 9%)",
} as const

const AMBER_400 = "oklch(0.828 0.189 84.429)"
const AMBER_500 = "oklch(0.769 0.188 70.08)"
const RED_300 = "oklch(0.808 0.114 19.571)"

const withAlpha = (color: string, alpha: number) => color.replace(")", ` / ${String(alpha)})`)

export const THEME = {
  accent: DARK_TOKENS.ring,
  accentDim: withAlpha(DARK_TOKENS.ring, 0.16),
  accentMuted: withAlpha(DARK_TOKENS.ring, 0.45),
  accentEdge: withAlpha(DARK_TOKENS.ring, 0.3),
  accentSoft: withAlpha(DARK_TOKENS.ring, 0.1),
  background: DARK_TOKENS.background,
  backgroundShade: withAlpha(DARK_TOKENS.background, 0.55),
  border: DARK_TOKENS.border,
  borderLit: withAlpha(DARK_TOKENS.foreground, 0.15),
  card: DARK_TOKENS.card,
  destructive: DARK_TOKENS.destructive,
  destructiveEdge: withAlpha(DARK_TOKENS.destructive, 0.25),
  destructiveSoft: withAlpha(DARK_TOKENS.destructive, 0.1),
  destructiveText: RED_300,
  footerGround: withAlpha(DARK_TOKENS.muted, 0.4),
  foreground: DARK_TOKENS.foreground,
  hairline: "oklch(0.28 0.006 265)",
  hairlineLit: "oklch(0.36 0.007 265)",
  input: DARK_TOKENS.input,
  inputGround: withAlpha(DARK_TOKENS.foreground, 0.04),
  muted: DARK_TOKENS.muted,
  mutedForeground: DARK_TOKENS["muted-foreground"],
  popover: DARK_TOKENS.popover,
  rowHover: withAlpha(DARK_TOKENS.muted, 0.5),
  series: DARK_TOKENS["chart-2"],
  seriesDim: withAlpha(DARK_TOKENS["chart-2"], 0.22),
  sidebar: DARK_TOKENS.sidebar,
  sidebarAccent: DARK_TOKENS["sidebar-accent"],
  sidebarBorder: DARK_TOKENS["sidebar-border"],
  sidebarForegroundSoft: withAlpha(DARK_TOKENS.foreground, 0.8),
  warningEdge: withAlpha(AMBER_500, 0.25),
  warningSoft: withAlpha(AMBER_500, 0.1),
  warningText: AMBER_400,
} as const

export const FPS = 60

export const SURFACE_DURATION = 10 * FPS

export const TOUR_DURATION = 12 * FPS

export const BAND_DURATION = 8 * FPS

export const TERMINAL_DURATION = 11 * FPS

export const WIDE_DURATION = 22 * FPS

export const SEAM = 0.4 * FPS

export const TYPE = {
  label: { fontSize: 30, fontWeight: 500, letterSpacing: "0.09em", textTransform: "uppercase" },
  mono: { fontSize: 28, fontWeight: 400, letterSpacing: "0.01em" },
  readout: { fontSize: 78, fontWeight: 600, letterSpacing: "-0.035em" },
  readoutSmall: { fontSize: 54, fontWeight: 600, letterSpacing: "-0.03em" },
} as const
