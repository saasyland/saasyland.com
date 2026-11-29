import type { LandingVideoValues } from "../../../src/data/landing-videos"
import { I18N } from "../../../src/integrations/use-intl/i18n.config"

import { AbsoluteFill, Easing, Interactive, interpolate, useCurrentFrame } from "remotion"
import { useTranslations } from "use-intl/react"

import { Plate } from "../components/plate"
import { MONO, SANS } from "../fonts"
import { FPS, THEME, TYPE } from "../theme"
import type { VideoProps } from "../props"

const PAD = 52

const LOCALES_PATH = "src/integrations/use-intl/i18n.config.ts"
const LISTED_LOCALES = 3

const audits = (values: LandingVideoValues) =>
  [
    { id: "coverage", line: `"lines": { "pct": ${String(values.coverageThreshold)} }`, path: values.coverageSummaryPath },
    { id: "gate", line: `run: ${values.coverageCommand}`, path: values.ciWorkflowPath },
    {
      id: "locales",
      line: `${I18N.SUPPORTED_LOCALES.slice(0, LISTED_LOCALES)
        .map((locale) => JSON.stringify(locale))
        .join(", ")}, …`,
      path: LOCALES_PATH,
    },
  ] as const

const HOLD = 2.6 * FPS
const RESOLVE = 0.55 * FPS

function Audits({ values }: Readonly<{ values: LandingVideoValues }>) {
  const t = useTranslations("pages.landing.record")
  const claims = useTranslations("pages.landing.record.repository-facts")
  const frame = useCurrentFrame()
  const entries = audits(values)
  const index = Math.min(entries.length - 1, Math.floor(frame / HOLD))
  const audit = entries[index] ?? entries[0]
  const local = frame - index * HOLD

  const enter = interpolate(local, [0, 0.3 * FPS], [0, 1], {
    easing: Easing.bezier(0.16, 1, 0.3, 1),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  })
  const resolved = local >= RESOLVE + 0.4 * FPS
  const scan = interpolate(local, [RESOLVE, RESOLVE + 0.4 * FPS], [0, 1], {
    easing: Easing.bezier(0.32, 0, 0.2, 1),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  })

  return (
    <AbsoluteFill style={{ justifyContent: "space-between", padding: PAD }}>
      <div style={{ alignItems: "baseline", display: "flex", justifyContent: "space-between" }}>
        <span style={{ ...TYPE.label, color: THEME.mutedForeground, fontFamily: MONO }}>{t("columns.claim")}</span>
        <span style={{ ...TYPE.label, color: THEME.mutedForeground, fontFamily: MONO }}>{t("columns.evidence")}</span>
      </div>

      <Interactive.Div name="Audit" style={{ opacity: enter }}>
        <div style={{ alignItems: "center", display: "flex", gap: 20 }}>
          <span
            style={{
              alignItems: "center",
              backgroundColor: resolved ? THEME.accent : "transparent",
              border: `2px solid ${resolved ? THEME.accent : THEME.hairlineLit}`,
              borderRadius: 6,
              color: THEME.background,
              display: "flex",
              fontSize: 22,
              height: 32,
              justifyContent: "center",
              width: 32,
            }}
          >
            {resolved ? "✓" : ""}
          </span>
          <span style={{ ...TYPE.readoutSmall, color: THEME.foreground, fontFamily: SANS }}>
            {claims(`items.${audit.id}.claim`, { coverageThreshold: values.coverageThreshold, languages: values.languages })}
          </span>
        </div>

        <div
          style={{
            border: `1px solid ${THEME.hairline}`,
            borderRadius: 12,
            marginTop: 26,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              borderBottom: `1px solid ${THEME.hairline}`,
              color: THEME.mutedForeground,
              fontFamily: MONO,
              fontSize: 24,
              padding: "14px 22px",
            }}
          >
            {audit.path}
          </div>
          <div style={{ padding: "20px 22px", position: "relative" }}>
            <span
              style={{
                backgroundColor: THEME.accentDim,
                bottom: 14,
                left: 14,
                position: "absolute",
                scale: `${scan} 1`,
                top: 14,
                transformOrigin: "left center",
                width: "calc(100% - 28px)",
              }}
            />
            <span
              style={{
                color: resolved ? THEME.foreground : THEME.mutedForeground,
                fontFamily: MONO,
                fontSize: 28,
                position: "relative",
              }}
            >
              {audit.line}
            </span>
          </div>
        </div>
      </Interactive.Div>

      <div style={{ display: "flex", gap: 8 }}>
        {entries.map((item, tick) => (
          <span
            key={item.path}
            style={{
              backgroundColor: tick === index ? THEME.accent : THEME.muted,
              borderRadius: 2,
              height: 4,
              width: tick === index ? 96 : 48,
            }}
          />
        ))}
      </div>
    </AbsoluteFill>
  )
}

export function RecordAudit({ locale, messages, values }: VideoProps) {
  return (
    <Plate ground={THEME.background} locale={locale} messages={messages}>
      <Audits values={values} />
    </Plate>
  )
}
