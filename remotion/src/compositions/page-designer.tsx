import type { ReactNode } from "react"

import { AbsoluteFill, Easing, Interactive, interpolate, useCurrentFrame } from "remotion"
import { useTranslations } from "use-intl/react"

import { Header, Panel } from "../components/app-chrome"
import { Plate } from "../components/plate"
import { MONO, SANS } from "../fonts"
import { FPS, THEME } from "../theme"
import type { VideoProps } from "../props"

const PAD = 28
const LIBRARY = ["hero", "features", "video", "testimonials", "pricing", "faq"] as const
const ALIGNMENTS = ["left", "center", "right"] as const
const PADDINGS = ["paddingTop", "paddingBottom"] as const

const CYCLE = 2.5 * FPS
const ALIGN_SEQUENCE = [0, 1, 2, 0] as const
const PADDING_SEQUENCE = [96, 128, 112, 96] as const

const accent = (chunks: ReactNode) => <span style={{ color: THEME.accent }}>{chunks}</span>

const line = (chunks: ReactNode) => <span style={{ display: "block" }}>{chunks}</span>

function Designer() {
  const t = useTranslations("landing-videos.page-designer")
  const frame = useCurrentFrame()

  const step = Math.min(ALIGN_SEQUENCE.length - 1, Math.floor(frame / CYCLE))
  const alignIndex = ALIGN_SEQUENCE[step] ?? 0

  const paddingValue = Math.round(
    interpolate(
      frame,
      PADDING_SEQUENCE.map((_, index) => index * CYCLE),
      [...PADDING_SEQUENCE],
      {
        easing: Easing.bezier(0.16, 1, 0.3, 1),
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      },
    ),
  )

  const editing =
    interpolate(frame % CYCLE, [0, 0.08 * CYCLE, 0.5 * CYCLE, 0.7 * CYCLE], [0, 1, 1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }) > 0.5

  return (
    <AbsoluteFill style={{ flexDirection: "column" }}>
      <Header crumb={t("crumb")} opacity={1} />

      <div style={{ display: "flex", flexGrow: 1, gap: 0, padding: PAD }}>
        <Panel style={{ borderBottomRightRadius: 0, borderRight: "none", borderTopRightRadius: 0, flexShrink: 0, width: 300 }}>
          <div
            style={{
              borderBottom: `1px solid ${THEME.hairline}`,
              color: THEME.mutedForeground,
              fontFamily: MONO,
              fontSize: 13,
              letterSpacing: "0.09em",
              padding: "16px 20px",
              textTransform: "uppercase",
            }}
          >
            {t("library.title")}
          </div>
          {LIBRARY.map((item, index) => (
            <div
              key={item}
              style={{
                alignItems: "center",
                backgroundColor: index === 0 ? THEME.muted : "transparent",
                borderBottom: `1px solid ${THEME.hairline}`,
                color: index === 0 ? THEME.foreground : THEME.mutedForeground,
                display: "flex",
                fontFamily: SANS,
                fontSize: 16,
                gap: 12,
                padding: "15px 20px",
              }}
            >
              <span
                style={{
                  backgroundColor: index === 0 ? THEME.accent : THEME.mutedForeground,
                  borderRadius: 3,
                  height: 11,
                  opacity: index === 0 ? 1 : 0.5,
                  width: 11,
                }}
              />
              {t(`library.sections.${item}`)}
            </div>
          ))}
        </Panel>

        <Panel style={{ borderRadius: 0, flexGrow: 1, minWidth: 0, padding: 26 }}>
          <div
            style={{
              border: `1px solid ${THEME.accent}`,
              borderRadius: 10,
              paddingBottom: paddingValue,
              paddingTop: paddingValue,
              position: "relative",
              textAlign: alignIndex === 1 ? "center" : "left",
            }}
          >
            <span
              style={{
                backgroundColor: THEME.foreground,
                borderRadius: 5,
                color: THEME.background,
                fontFamily: MONO,
                fontSize: 12,
                left: -1,
                letterSpacing: "0.08em",
                padding: "4px 9px",
                position: "absolute",
                textTransform: "uppercase",
                top: -1,
              }}
            >
              {t("canvas.selected")}
            </span>
            <div style={{ padding: "0 40px" }}>
              <div
                style={{
                  color: THEME.foreground,
                  fontFamily: SANS,
                  fontSize: 46,
                  fontWeight: 600,
                  letterSpacing: "-0.035em",
                  lineHeight: 1.1,
                }}
              >
                {t.rich("canvas.title", { accent, line })}
              </div>
              <div style={{ color: THEME.mutedForeground, fontFamily: SANS, fontSize: 19, marginTop: 16 }}>{t("canvas.lead")}</div>
              <div
                style={{
                  display: "flex",
                  gap: 12,
                  justifyContent: alignIndex === 1 ? "center" : "flex-start",
                  marginTop: 26,
                }}
              >
                <span
                  style={{
                    backgroundColor: THEME.foreground,
                    borderRadius: 9,
                    color: THEME.background,
                    fontFamily: SANS,
                    fontSize: 16,
                    fontWeight: 600,
                    padding: "11px 20px",
                  }}
                >
                  {t("canvas.primary")}
                </span>
                <span
                  style={{
                    border: `1px solid ${THEME.hairline}`,
                    borderRadius: 9,
                    color: THEME.foreground,
                    fontFamily: SANS,
                    fontSize: 16,
                    padding: "11px 20px",
                  }}
                >
                  {t("canvas.secondary")}
                </span>
              </div>
            </div>
          </div>

          <div
            style={{
              border: `1px solid ${THEME.hairline}`,
              borderRadius: 10,
              marginTop: 16,
              opacity: 0.55,
              padding: "56px 40px",
              textAlign: "center",
            }}
          >
            <div style={{ color: THEME.foreground, fontFamily: SANS, fontSize: 30, fontWeight: 600, letterSpacing: "-0.03em" }}>
              {t("canvas.next.title")}
            </div>
            <div style={{ color: THEME.mutedForeground, fontFamily: SANS, fontSize: 17, marginTop: 10 }}>{t("canvas.next.lead")}</div>
            <div style={{ display: "flex", gap: 14, justifyContent: "center", marginTop: 22 }}>
              {[0, 1, 2].map((tile) => (
                <span key={tile} style={{ backgroundColor: THEME.muted, borderRadius: 8, height: 68, width: 200 }} />
              ))}
            </div>
          </div>
        </Panel>

        <Panel style={{ borderBottomLeftRadius: 0, borderLeft: "none", borderTopLeftRadius: 0, flexShrink: 0, width: 330 }}>
          <div
            style={{
              alignItems: "center",
              borderBottom: `1px solid ${THEME.hairline}`,
              display: "flex",
              justifyContent: "space-between",
              padding: "16px 20px",
            }}
          >
            <span style={{ color: THEME.foreground, fontFamily: SANS, fontSize: 17, fontWeight: 600 }}>{t("properties.title")}</span>
          </div>

          <div style={{ borderBottom: `1px solid ${THEME.hairline}`, padding: "18px 20px" }}>
            <div
              style={{
                color: THEME.mutedForeground,
                fontFamily: MONO,
                fontSize: 12,
                letterSpacing: "0.09em",
                textTransform: "uppercase",
              }}
            >
              {t("properties.alignment")}
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
              {ALIGNMENTS.map((option, index) => (
                <span
                  key={option}
                  style={{
                    backgroundColor: index === alignIndex ? THEME.muted : "transparent",
                    border: `1px solid ${index === alignIndex ? THEME.accent : THEME.hairline}`,
                    borderRadius: 8,
                    color: index === alignIndex ? THEME.foreground : THEME.mutedForeground,
                    fontFamily: SANS,
                    fontSize: 15,
                    padding: "8px 14px",
                  }}
                >
                  {t(`properties.alignments.${option}`)}
                </span>
              ))}
            </div>
          </div>

          <div style={{ borderBottom: `1px solid ${THEME.hairline}`, padding: "18px 20px" }}>
            <div
              style={{
                color: THEME.mutedForeground,
                fontFamily: MONO,
                fontSize: 12,
                letterSpacing: "0.09em",
                textTransform: "uppercase",
              }}
            >
              {t("properties.spacing")}
            </div>
            <div style={{ display: "flex", gap: 10, marginTop: 12 }}>
              {PADDINGS.map((padding) => (
                <div key={padding} style={{ flexBasis: 0, flexGrow: 1, minWidth: 0 }}>
                  <div style={{ color: THEME.mutedForeground, fontFamily: SANS, fontSize: 13 }}>{t(`properties.${padding}`)}</div>
                  <div
                    style={{
                      alignItems: "center",
                      border: `1px solid ${editing ? THEME.accent : THEME.hairline}`,
                      borderRadius: 8,
                      color: THEME.foreground,
                      display: "flex",
                      fontFamily: MONO,
                      fontSize: 16,
                      fontVariantNumeric: "tabular-nums",
                      justifyContent: "space-between",
                      marginTop: 7,
                      padding: "9px 12px",
                    }}
                  >
                    {paddingValue}
                    <span style={{ color: THEME.mutedForeground, fontSize: 13 }}>px</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <Interactive.Div
            name="Publish"
            style={{
              alignItems: "center",
              backgroundColor: THEME.foreground,
              borderRadius: 9,
              color: THEME.background,
              display: "flex",
              fontFamily: SANS,
              fontSize: 16,
              fontWeight: 600,
              justifyContent: "center",
              margin: 20,
              padding: "12px 0",
            }}
          >
            {t("properties.publish")}
          </Interactive.Div>
        </Panel>
      </div>
    </AbsoluteFill>
  )
}

export function PageDesigner({ locale, messages }: VideoProps) {
  return (
    <Plate ground={THEME.background} locale={locale} messages={messages} seam={false}>
      <Designer />
    </Plate>
  )
}
