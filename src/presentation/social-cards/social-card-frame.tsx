import type { JSX, PropsWithChildren } from "react"

import { SOCIAL_CARD_FONTS } from "~/src/integrations/takumi/takumi.fonts"

import { APP_DOMAIN } from "~/src/presentation/branding"

export const SocialCardFrame = ({ children }: PropsWithChildren): JSX.Element => (
  <div
    style={{
      backgroundColor: "var(--background)",
      color: "var(--foreground)",
      display: "flex",
      fontFamily: SOCIAL_CARD_FONTS.SANS,
      height: "100%",
      position: "relative",
      width: "100%",
    }}
  >
    <div className="field-grid" style={{ inset: "0", position: "absolute" }} />
    <div className="field-signal" style={{ inset: "0", position: "absolute" }} />
    <div style={{ display: "flex", flexDirection: "column", flexGrow: "1", padding: "4.5rem 5rem", position: "relative" }}>
      {children}
      <span style={{ color: "var(--muted-foreground)", fontFamily: SOCIAL_CARD_FONTS.MONO, fontSize: "1.5rem", letterSpacing: "0.01em" }}>
        {APP_DOMAIN}
      </span>
    </div>
  </div>
)
