import { LANDING_VIDEO_SIZES } from "../../../src/data/landing-videos"

import { AbsoluteFill, Easing, Interactive, interpolate, useCurrentFrame } from "remotion"
import { useFormatter, useTranslations } from "use-intl/react"

import { Plate } from "../components/plate"
import { MONO } from "../fonts"
import { FPS, THEME, TYPE } from "../theme"
import type { VideoProps } from "../props"

const SIZE = LANDING_VIDEO_SIZES["cost-curve"]

const PAD = 52
const CHART_TOP = 214
const CHART_BOTTOM = SIZE.height - PAD - 46
const CHART_LEFT = PAD
const CHART_RIGHT = SIZE.width - PAD
const CHART_HEIGHT = CHART_BOTTOM - CHART_TOP

const PEAK_USERS = 50_000

const DRAW_START = 0.6 * FPS
const DRAW_END = 5.4 * FPS

const SAMPLES = 64

function meteredCost(t: number): number {
  const FREE_TIER = 0.18
  if (t <= FREE_TIER) {
    return 0
  }
  return ((t - FREE_TIER) / (1 - FREE_TIER)) ** 1.7
}

function meteredPath(progress: number): string {
  const points: string[] = []
  for (let index = 0; index <= SAMPLES; index++) {
    const t = (index / SAMPLES) * progress
    const x = CHART_LEFT + (CHART_RIGHT - CHART_LEFT) * t
    const y = CHART_BOTTOM - CHART_HEIGHT * meteredCost(t)
    points.push(`${index === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`)
  }
  return points.join(" ")
}

function Curve({ authCost }: Readonly<{ authCost: string }>) {
  const t = useTranslations("landing-videos.cost-curve")
  const format = useFormatter()
  const frame = useCurrentFrame()
  const progress = interpolate(frame, [DRAW_START, DRAW_END], [0, 1], {
    easing: Easing.bezier(0.32, 0, 0.2, 1),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  })
  const users = Math.round(progress * PEAK_USERS)

  return (
    <>
      <AbsoluteFill name="Readouts" style={{ padding: PAD }}>
        <div style={{ display: "flex", gap: 40, justifyContent: "space-between" }}>
          <Interactive.Div name="Users">
            <div style={{ ...TYPE.label, color: THEME.mutedForeground, fontFamily: MONO }}>{t("users")}</div>
            <div style={{ ...TYPE.readout, color: THEME.foreground, fontVariantNumeric: "tabular-nums", marginTop: 14 }}>
              {format.number(users)}
            </div>
          </Interactive.Div>

          <Interactive.Div name="Bill" style={{ textAlign: "right" }}>
            <div style={{ ...TYPE.label, color: THEME.mutedForeground, fontFamily: MONO }}>{t("bill")}</div>
            <div
              style={{
                ...TYPE.readout,
                color: THEME.accent,
                fontVariantNumeric: "tabular-nums",
                marginTop: 14,
              }}
            >
              {authCost}
            </div>
          </Interactive.Div>
        </div>
      </AbsoluteFill>

      <AbsoluteFill name="Chart">
        <svg height={SIZE.height} viewBox={`0 0 ${SIZE.width} ${SIZE.height}`} width={SIZE.width}>
          <defs>
            <linearGradient id="meteredFill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={THEME.series} stopOpacity={0.38} />
              <stop offset="100%" stopColor={THEME.series} stopOpacity={0} />
            </linearGradient>
          </defs>

          <line stroke={THEME.hairline} strokeWidth={1} x1={CHART_LEFT} x2={CHART_RIGHT} y1={CHART_BOTTOM} y2={CHART_BOTTOM} />

          <path
            d={`${meteredPath(progress)} L${(CHART_LEFT + (CHART_RIGHT - CHART_LEFT) * progress).toFixed(1)} ${CHART_BOTTOM} L${CHART_LEFT} ${CHART_BOTTOM} Z`}
            fill="url(#meteredFill)"
          />
          <path d={meteredPath(progress)} fill="none" stroke={THEME.series} strokeLinecap="round" strokeWidth={3} />

          <line
            stroke={THEME.accent}
            strokeLinecap="round"
            strokeWidth={4}
            x1={CHART_LEFT}
            x2={CHART_LEFT + (CHART_RIGHT - CHART_LEFT) * progress}
            y1={CHART_BOTTOM - 3}
            y2={CHART_BOTTOM - 3}
          />
          <circle
            cx={CHART_LEFT + (CHART_RIGHT - CHART_LEFT) * progress}
            cy={CHART_BOTTOM - 3}
            fill={THEME.accent}
            r={7}
            stroke={THEME.background}
            strokeWidth={4}
          />
        </svg>
      </AbsoluteFill>

      <AbsoluteFill name="Legend" style={{ justifyContent: "flex-end", padding: PAD }}>
        <div style={{ display: "flex", gap: 40, ...TYPE.mono, fontFamily: MONO }}>
          <span style={{ alignItems: "center", color: THEME.mutedForeground, display: "flex", gap: 12 }}>
            <span style={{ backgroundColor: THEME.series, height: 3, width: 22 }} />
            {t("metered")}
          </span>
          <span style={{ alignItems: "center", color: THEME.accent, display: "flex", gap: 12 }}>
            <span style={{ backgroundColor: THEME.accent, height: 4, width: 22 }} />
            {t("owned")}
          </span>
        </div>
      </AbsoluteFill>
    </>
  )
}

export function CostCurve({ locale, messages, values }: VideoProps) {
  return (
    <Plate ground={THEME.background} locale={locale} messages={messages}>
      <Curve authCost={values.authCost} />
    </Plate>
  )
}
