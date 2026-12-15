import type { ReactNode } from "react"

import { useTranslations } from "use-intl/react"

import { MONO, SANS } from "../fonts"
import { THEME } from "../theme"

const HEADER_HEIGHT = 84

export function Header({ crumb, opacity }: Readonly<{ crumb: string; opacity: number }>) {
  const t = useTranslations("pages.admin.components")
  const palette = useTranslations("components.custom.command-palette")

  return (
    <div
      style={{
        alignItems: "center",
        borderBottom: `1px solid ${THEME.hairline}`,
        display: "flex",
        flexShrink: 0,
        height: HEADER_HEIGHT,
        justifyContent: "space-between",
        opacity,
        padding: "0 28px",
      }}
    >
      <div style={{ alignItems: "center", color: THEME.mutedForeground, display: "flex", fontFamily: SANS, fontSize: 16, gap: 10 }}>
        <span>{t("breadcrumbs.home")}</span>
        <span style={{ opacity: 0.4 }}>/</span>
        <span style={{ color: THEME.foreground, fontWeight: 500 }}>{crumb}</span>
      </div>
      <div
        style={{
          alignItems: "center",
          border: `1px solid ${THEME.hairline}`,
          borderRadius: 9,
          color: THEME.mutedForeground,
          display: "flex",
          fontFamily: SANS,
          fontSize: 15,
          gap: 10,
          height: 38,
          padding: "0 12px",
        }}
      >
        {palette("admin.title")}
        <span style={{ color: THEME.mutedForeground, fontFamily: MONO, fontSize: 13, opacity: 0.7 }}>⌘K</span>
      </div>
    </div>
  )
}

export function Panel({ children, style }: Readonly<{ children: ReactNode; style?: React.CSSProperties }>) {
  return (
    <div
      style={{
        backgroundColor: THEME.card,
        border: `1px solid ${THEME.hairline}`,
        borderRadius: 14,
        overflow: "hidden",
        ...style,
      }}
    >
      {children}
    </div>
  )
}
